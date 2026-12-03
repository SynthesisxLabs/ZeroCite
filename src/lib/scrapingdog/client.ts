import crypto from "node:crypto";
import { getCachedEntry, logCreditCall, setCachedEntry } from "@/lib/db";
import type {
  CallScrapingdogOptions,
  SanitizedAccountTelemetry,
  ScrapingdogCallResult,
  ScrapingdogEndpoint,
} from "./types";

const BASE_URL = "https://api.scrapingdog.com";
const DEFAULT_REQUEST_TIMEOUT_MS = 24_000;
const ENDPOINT_TIMEOUT_MS: Partial<Record<ScrapingdogEndpoint, number>> = {
  "/google": 18_000,
  "/google/ai_overview": 12_000,
  "/google/ai_mode": 18_000,
  "/chatgpt": 52_000,
  "/scrape": 11_000,
  "/account": 10_000,
};
const MAX_CONCURRENCY = 5;
const MAX_RETRIES = 3;
const ACCOUNT_CACHE_TTL_MS = 15_000;

class Semaphore {
  private active = 0;
  private queue: Array<() => void> = [];

  constructor(private readonly limit: number) {}

  async acquire(): Promise<void> {
    if (this.active < this.limit) {
      this.active += 1;
      return;
    }
    await new Promise<void>((resolve) => {
      this.queue.push(() => {
        this.active += 1;
        resolve();
      });
    });
  }

  release(): void {
    this.active = Math.max(0, this.active - 1);
    const next = this.queue.shift();
    if (next) next();
  }
}

const upstreamSemaphore = new Semaphore(MAX_CONCURRENCY);

let accountMemoryCache: {
  expiresAt: number;
  value: SanitizedAccountTelemetry;
} | null = null;

export function resetAccountCacheForTests(): void {
  accountMemoryCache = null;
}

/**
 * Strips sensitive keys (such as api_key) before logging or hashing.
 */
export function sanitizeParams(
  params: Record<string, string | number | boolean | undefined | null> = {},
): Record<string, string> {
  const entries = Object.entries(params)
    .filter(
      ([k, v]) =>
        v !== undefined &&
        v !== null &&
        v !== "" &&
        k.toLowerCase() !== "api_key" &&
        k.toLowerCase() !== "apikey",
    )
    .map(([k, v]) => [k, String(v)] as const)
    .sort(([a], [b]) => a.localeCompare(b));

  return Object.fromEntries(entries);
}

/**
 * Redacts any API keys from error messages or direct URLs.
 */
export function redactSecrets(input: string): string {
  return input.replace(/([?&]api_key=)[^&\s]+/gi, "$1[REDACTED]");
}

/**
 * Estimates Scrapingdog credit cost using verified documentation rates.
 */
export function estimateEndpointCredits(
  endpoint: ScrapingdogEndpoint,
  params: Record<string, string> = {},
): number {
  switch (endpoint) {
    case "/account":
      return 0;
    case "/google":
      return params.advance_search === "true" || params.mob_search === "true"
        ? 10
        : 5;
    case "/google/ai_overview":
      return 5;
    case "/google/ai_mode":
      return 10;
    case "/google_images":
      return 10;
    case "/google_videos":
      return 5;
    case "/chatgpt":
      return 10;
    case "/scrape": {
      const isDynamic = params.dynamic === "true";
      const isPremium = params.premium === "true";
      if (isDynamic && isPremium) return 25;
      if (!isDynamic && isPremium) return 10;
      return isDynamic ? 5 : 1;
    }
    default:
      return 1;
  }
}

/**
 * Computes deterministic SHA-256 cache key excluding api_key.
 */
export function buildCacheKey(
  endpoint: ScrapingdogEndpoint,
  sanitizedParams: Record<string, string>,
  directUrl?: string,
): string {
  const target = directUrl
    ? redactSecrets(directUrl)
    : `${endpoint}?${new URLSearchParams(sanitizedParams).toString()}`;
  return crypto.createHash("sha256").update(target).digest("hex");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapHttpError(status: number): {
  errorCode: ScrapingdogCallResult["errorCode"];
  message: string;
} {
  switch (status) {
    case 400:
      return {
        errorCode: "BAD_REQUEST",
        message: "Bad request parameters sent to Scrapingdog.",
      };
    case 401:
      return {
        errorCode: "UNAUTHORIZED",
        message: "Invalid or missing SCRAPINGDOG_API_KEY in .env.local.",
      };
    case 403:
      return {
        errorCode: "PLAN_FORBIDDEN",
        message: "Current Scrapingdog plan does not include this API endpoint.",
      };
    case 404:
    case 410:
      return {
        errorCode: "NO_CONTENT",
        message:
          status === 410
            ? "Target URL returned no content (HTTP 410)."
            : "Requested resource not found (HTTP 404).",
      };
    case 429:
      return {
        errorCode: "RATE_LIMITED",
        message: "Scrapingdog rate or concurrency limit reached (HTTP 429).",
      };
    default:
      return {
        errorCode: "UPSTREAM_ERROR",
        message: `Scrapingdog returned HTTP ${status}.`,
      };
  }
}

/**
 * Central Scrapingdog HTTP client with blocklists, Supabase SHA-256 caching,
 * concurrency limiting, exponential 429/202 backoff, and strict secret scrubbing.
 */
export async function callScrapingdog<T = unknown>(
  options: CallScrapingdogOptions,
): Promise<ScrapingdogCallResult<T>> {
  const startedAt = Date.now();
  const rawEndpoint = options.endpoint as string;
  const normalizedParams = sanitizeParams(options.params);

  // Never allow accidental 50-100 credit LinkedIn profile scraping.
  if (
    rawEndpoint.includes("/profile") ||
    normalizedParams.type === "profile"
  ) {
    return {
      ok: false,
      status: 403,
      cacheHit: false,
      estimatedCredits: 0,
      latencyMs: Date.now() - startedAt,
      data: null,
      error: "Blocked high-cost LinkedIn profile endpoint per ZeroCite guard.",
      errorCode: "BLOCKED_ENDPOINT",
    };
  }

  // Enforce dynamic=false default on /scrape to prevent unintentional 5-cr renders.
  if (options.endpoint === "/scrape" && !("dynamic" in normalizedParams)) {
    normalizedParams.dynamic = "false";
  }

  const estimatedCredits = estimateEndpointCredits(
    options.endpoint,
    normalizedParams,
  );
  const cacheKey = buildCacheKey(
    options.endpoint,
    normalizedParams,
    options.directUrl,
  );
  const summaryLabel = options.directUrl
    ? redactSecrets(options.directUrl).slice(0, 180)
    : JSON.stringify(normalizedParams);

  // Skip persistent cache for volatile /account checks or explicit bypass.
  const canUseCache =
    options.endpoint !== "/account" && !options.bypassCache;

  if (canUseCache) {
    const cached = await getCachedEntry(cacheKey, options.cacheMaxAgeMs);
    if (cached) {
      const latencyMs = Date.now() - startedAt;
      await logCreditCall({
        session_id: options.sessionId ?? null,
        endpoint: options.endpoint,
        params_summary: summaryLabel,
        cache_hit: 1,
        estimated_credits: cached.credits_estimated,
        latency_ms: latencyMs,
        status_code: 200,
        created_at: Date.now(),
      });

      const trimmedBody = cached.response_body.trimStart();
      const looksLikeJson =
        !options.expectText &&
        (cached.content_type.includes("json") ||
          trimmedBody.startsWith("{") ||
          trimmedBody.startsWith("["));
      let parsed: T | null = null;
      if (looksLikeJson) {
        try {
          parsed = JSON.parse(cached.response_body) as T;
        } catch {
          parsed = null;
        }
      }

      return {
        ok: true,
        status: 200,
        cacheHit: true,
        estimatedCredits: cached.credits_estimated,
        latencyMs,
        data: parsed,
        rawText: !looksLikeJson ? cached.response_body : undefined,
      };
    }
  }

  const apiKey = process.env.SCRAPINGDOG_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 401,
      cacheHit: false,
      estimatedCredits: 0,
      latencyMs: Date.now() - startedAt,
      data: null,
      error: "SCRAPINGDOG_API_KEY is not configured in .env.local.",
      errorCode: "MISSING_API_KEY",
    };
  }

  let url: URL;
  try {
    url = options.directUrl
      ? new URL(options.directUrl)
      : new URL(`${BASE_URL}${options.endpoint}`);
  } catch {
    return {
      ok: false,
      status: 400,
      cacheHit: false,
      estimatedCredits: 0,
      latencyMs: Date.now() - startedAt,
      data: null,
      error: "Invalid Scrapingdog request URL.",
      errorCode: "BAD_REQUEST",
    };
  }
  if (!options.directUrl) {
    for (const [k, v] of Object.entries(normalizedParams)) {
      url.searchParams.set(k, v);
    }
  }
  url.searchParams.set("api_key", apiKey);

  let lastStatus = 500;
  let lastErrorCode: ScrapingdogCallResult["errorCode"] = "NETWORK_ERROR";
  let lastMessage = "Upstream request failed.";

  const effectiveTimeoutMs =
    options.timeoutMs ??
    ENDPOINT_TIMEOUT_MS[options.endpoint] ??
    DEFAULT_REQUEST_TIMEOUT_MS;

  await upstreamSemaphore.acquire();
  try {
    for (let attempt = 0; attempt < MAX_RETRIES; attempt += 1) {
      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => {
        controller.abort();
      }, effectiveTimeoutMs);

      try {
        const res = await fetch(url.toString(), {
          method: "GET",
          signal: controller.signal,
          cache: "no-store",
        });
        clearTimeout(timeoutHandle);
        lastStatus = res.status;

        if (res.status === 200) {
          const contentType = res.headers.get("content-type") ?? "text/plain";
          const bodyText = await res.text();
          const latencyMs = Date.now() - startedAt;

          const shouldParseJson =
            !options.expectText &&
            (contentType.includes("json") ||
              bodyText.trimStart().startsWith("{") ||
              bodyText.trimStart().startsWith("["));

          let parsed: T | null = null;
          if (shouldParseJson) {
            try {
              parsed = JSON.parse(bodyText) as T;
            } catch {
              parsed = null;
            }
          }

          if (canUseCache && isCacheablePayload(options.endpoint, bodyText, parsed)) {
            await setCachedEntry({
              cache_key: cacheKey,
              endpoint: options.endpoint,
              params_json: JSON.stringify(normalizedParams),
              response_body: bodyText,
              content_type: contentType,
              status_code: 200,
              credits_estimated: estimatedCredits,
              created_at: Date.now(),
            });
          }

          if (options.endpoint !== "/account") {
            await logCreditCall({
              session_id: options.sessionId ?? null,
              endpoint: options.endpoint,
              params_summary: summaryLabel,
              cache_hit: 0,
              estimated_credits: estimatedCredits,
              latency_ms: latencyMs,
              status_code: 200,
              created_at: Date.now(),
            });
          }

          return {
            ok: true,
            status: 200,
            cacheHit: false,
            estimatedCredits,
            latencyMs,
            data: parsed,
            rawText: options.expectText || !shouldParseJson ? bodyText : undefined,
          };
        }

        // Handle 202 queued or 429 rate-limited with bounded exponential backoff.
        if (res.status === 429 || res.status === 202) {
          lastErrorCode =
            res.status === 429 ? "RATE_LIMITED" : "QUEUED_TIMEOUT";
          lastMessage =
            res.status === 429
              ? "Scrapingdog concurrency/rate limit reached (429)."
              : "Scrapingdog job queued (202) without completed payload.";
          if (attempt < MAX_RETRIES - 1) {
            const backoffMs = 500 * Math.pow(2, attempt) + attempt * 100;
            await sleep(backoffMs);
            continue;
          }
          break;
        }

        const mapped = mapHttpError(res.status);
        lastErrorCode = mapped.errorCode;
        lastMessage = mapped.message;
        break;
      } catch (err) {
        clearTimeout(timeoutHandle);
        const isAbort =
          err instanceof Error &&
          (err.name === "AbortError" || err.message.includes("aborted"));
        lastStatus = isAbort ? 504 : 502;
        lastErrorCode = isAbort ? "TIMEOUT" : "NETWORK_ERROR";
        lastMessage = isAbort
          ? `Upstream request exceeded ${Math.round(effectiveTimeoutMs / 1000)}s timeout.`
          : redactSecrets(err instanceof Error ? err.message : "Network error");
        if (isAbort || attempt === MAX_RETRIES - 1) {
          break;
        }
        await sleep(500 * Math.pow(2, attempt));
      }
    }
  } finally {
    upstreamSemaphore.release();
  }

  const latencyMs = Date.now() - startedAt;
  if (options.endpoint !== "/account") {
    await logCreditCall({
      session_id: options.sessionId ?? null,
      endpoint: options.endpoint,
      params_summary: summaryLabel,
      cache_hit: 0,
      estimated_credits: 0,
      latency_ms: latencyMs,
      status_code: lastStatus,
      created_at: Date.now(),
    });
  }

  return {
    ok: false,
    status: lastStatus,
    cacheHit: false,
    estimatedCredits: 0,
    latencyMs,
    data: null,
    error: lastMessage,
    errorCode: lastErrorCode,
  };
}

/**
 * Fetches live account telemetry from `/account` with 15s in-memory caching,
 * deriving remainingCredits = requestLimit - requestUsed and stripping PII/apiKey.
 */
export async function fetchAccountTelemetry(
  forceRefresh = false,
): Promise<SanitizedAccountTelemetry> {
  const now = Date.now();
  if (!forceRefresh && accountMemoryCache && now < accountMemoryCache.expiresAt) {
    return {
      ...accountMemoryCache.value,
      cacheHit: true,
    };
  }

  const apiKey = process.env.SCRAPINGDOG_API_KEY?.trim();
  if (!apiKey) {
    return {
      configured: false,
      remainingCredits: null,
      requestLimit: null,
      requestUsed: null,
      threadCount: null,
      concurrency_limit: null,
      pack: null,
      validity: null,
      cachedAt: now,
      cacheHit: false,
    };
  }

  const res = await callScrapingdog<Record<string, unknown>>({
    endpoint: "/account",
    bypassCache: true,
  });

  if (!res.ok || !res.data) {
    return {
      configured: true,
      remainingCredits: null,
      requestLimit: null,
      requestUsed: null,
      threadCount: null,
      concurrency_limit: null,
      pack: null,
      validity: null,
      cachedAt: now,
      cacheHit: false,
      error: res.error ?? "Unable to load Scrapingdog telemetry.",
    };
  }

  const requestLimit = Number(res.data.requestLimit ?? 0);
  const requestUsed = Number(res.data.requestUsed ?? 0);
  const remainingCredits = Math.max(0, requestLimit - requestUsed);

  const sanitized: SanitizedAccountTelemetry = {
    configured: true,
    remainingCredits: Number.isFinite(remainingCredits) ? remainingCredits : null,
    requestLimit: Number.isFinite(requestLimit) ? requestLimit : null,
    requestUsed: Number.isFinite(requestUsed) ? requestUsed : null,
    threadCount:
      typeof res.data.threadCount === "number" ? res.data.threadCount : null,
    concurrency_limit:
      typeof res.data.concurrency_limit === "number"
        ? res.data.concurrency_limit
        : null,
    pack: typeof res.data.pack === "string" ? res.data.pack : null,
    validity: typeof res.data.validity === "number" ? res.data.validity : null,
    cachedAt: now,
    cacheHit: false,
  };

  accountMemoryCache = {
    expiresAt: now + ACCOUNT_CACHE_TTL_MS,
    value: sanitized,
  };

  return sanitized;
}

function isCacheablePayload(
  endpoint: ScrapingdogEndpoint,
  bodyText: string,
  parsed: unknown,
): boolean {
  if (endpoint === "/chatgpt" && parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    const conv = Array.isArray(obj.conversation) ? obj.conversation : [];
    const md = typeof obj.markdown === "string" ? obj.markdown.trim() : "";
    if (conv.length === 0 && !md) {
      return false;
    }
  }
  if (endpoint === "/scrape" && bodyText.trimStart().startsWith("{")) {
    try {
      const errObj = JSON.parse(bodyText) as Record<string, unknown>;
      if (typeof errObj.message === "string" && errObj.Tryurl) {
        return false;
      }
    } catch {
      // Ignore parse failure for non-JSON markdown
    }
  }
  return true;
}
