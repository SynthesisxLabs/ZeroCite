import { callScrapingdog } from "@/lib/scrapingdog";
import type { ScrapingdogCallResult } from "@/lib/scrapingdog/types";
import { validateSafePublicUrl } from "@/lib/security/url-guard";
import {
  normalizeDomain,
  parseAiMode,
  parseAiOverview,
  parseChatGpt,
  parseGoogleSearch,
  resolveCountryConfig,
} from "./parsers";
import type {
  ParsedAiSurface,
  ParsedChatGpt,
  ParsedGoogleSearch,
  SupportedCountry,
  SurfaceExecutionMeta,
} from "./geo/types";

export interface CollectedFourSurfaces {
  query: string;
  country: SupportedCountry;
  targetDomain: string;
  competitorDomain: string;
  google: ParsedGoogleSearch;
  aiOverview: ParsedAiSurface;
  aiMode: ParsedAiSurface;
  chatGpt: ParsedChatGpt;
  surfacesMeta: SurfaceExecutionMeta[];
  rawPayloads?: {
    google: unknown;
    aiOverview: unknown;
    aiMode: unknown;
    chatGpt: unknown;
  };
}

export interface ScrapedPageResult {
  url: string;
  domain: string;
  markdown: string;
  scrapeMode: "static" | "dynamic_fallback" | "direct_fetch";
  meta: SurfaceExecutionMeta;
}

const EMPTY_AI_SURFACE: ParsedAiSurface = {
  answerText: "",
  references: [],
  shoppingResults: [],
  inlineImagesCount: 0,
  inlineVideosCount: 0,
};

/**
 * Runs 4-surface search collection against Scrapingdog with bounded concurrency,
 * immediate <2 min ai_overview TTL resolution, and per-surface fault isolation.
 */
export async function collectFourSurfacesLive(options: {
  query: string;
  country?: string;
  targetDomain?: string;
  competitorDomain?: string;
  sessionId?: string;
  bypassCache?: boolean;
  includeRaw?: boolean;
  onSearchSurfacesReady?: (partial: CollectedFourSurfaces) => void;
}): Promise<CollectedFourSurfaces> {
  const locale = resolveCountryConfig(options.country);
  const query = options.query.trim();
  const targetDomain = normalizeDomain(options.targetDomain);
  const competitorDomain = normalizeDomain(options.competitorDomain);

  // Branch 1: /google followed IMMEDIATELY by /google/ai_overview (<2 min token TTL, never waiting on /chatgpt).
  const googleBranch = (async () => {
    const googleRes = await callScrapingdog({
      endpoint: "/google",
      params: {
        query,
        country: locale.country,
        domain: locale.googleDomain,
        advance_search: "true",
      },
      sessionId: options.sessionId,
      bypassCache: options.bypassCache,
    });

    const googleMeta: SurfaceExecutionMeta = {
      surface: "google",
      endpoint: "/google",
      status: googleRes.ok ? "OK" : "ERROR",
      httpStatus: googleRes.status,
      cacheHit: googleRes.cacheHit,
      estimatedCredits: googleRes.estimatedCredits,
      latencyMs: googleRes.latencyMs,
      note: googleRes.error,
    };

    const parsedGoogle = googleRes.ok
      ? parseGoogleSearch(googleRes.data)
      : {
          organicResults: [],
          discussionAndForums: [],
          peopleAlsoAsk: [],
          inlineShopping: [],
          inlineAiOverview: null,
        };

    let aiOverview: ParsedAiSurface = EMPTY_AI_SURFACE;
    let rawAiOverview: unknown = null;
    let aioMeta: SurfaceExecutionMeta;

    if (parsedGoogle.inlineAiOverview) {
      aiOverview = parsedGoogle.inlineAiOverview;
      rawAiOverview =
        googleRes.data && typeof googleRes.data === "object"
          ? ((googleRes.data as Record<string, unknown>).ai_overview ??
            (googleRes.data as Record<string, unknown>).aiOverview ??
            parsedGoogle.inlineAiOverview)
          : parsedGoogle.inlineAiOverview;
      aioMeta = {
        surface: "ai_overview",
        endpoint: "/google/ai_overview",
        status: "OK",
        httpStatus: 200,
        cacheHit: googleRes.cacheHit,
        estimatedCredits: 0,
        latencyMs: 0,
        note: "Inline inside /google response",
      };
    } else if (parsedGoogle.aiOverviewTriggerUrl) {
      const triggerUrl = parsedGoogle.aiOverviewTriggerUrl;
      const isScrapingdogDirect = triggerUrl.startsWith(
        "https://api.scrapingdog.com/",
      );
      const aioRes = await callScrapingdog({
        endpoint: "/google/ai_overview",
        ...(isScrapingdogDirect
          ? { directUrl: triggerUrl }
          : { params: { url: triggerUrl } }),
        sessionId: options.sessionId,
        bypassCache: options.bypassCache,
      });

      rawAiOverview = aioRes.ok ? aioRes.data : null;
      aiOverview = aioRes.ok ? parseAiOverview(aioRes.data) : EMPTY_AI_SURFACE;
      aioMeta = {
        surface: "ai_overview",
        endpoint: "/google/ai_overview",
        status: aioRes.ok
          ? aiOverview.answerText || aiOverview.references.length > 0
            ? "OK"
            : "NOT_PRESENT"
          : aioRes.status === 404 || aioRes.status === 410
            ? "NOT_PRESENT"
            : "ERROR",
        httpStatus: aioRes.status,
        cacheHit: aioRes.cacheHit,
        estimatedCredits: aioRes.estimatedCredits,
        latencyMs: aioRes.latencyMs,
        note: aioRes.error,
      };
    } else {
      aioMeta = {
        surface: "ai_overview",
        endpoint: "/google/ai_overview",
        status: "NOT_PRESENT",
        httpStatus: 204,
        cacheHit: false,
        estimatedCredits: 0,
        latencyMs: 0,
        note: "Google SERP did not trigger an AI Overview for this prompt.",
      };
    }

    return {
      googleRes,
      googleMeta,
      parsedGoogle,
      aiOverview,
      rawAiOverview,
      aioMeta,
    };
  })();

  // Branch 2: /google/ai_mode concurrently from t=0.
  const aiModeBranch = (async () => {
    const aiModeRes = await callScrapingdog({
      endpoint: "/google/ai_mode",
      params: {
        query,
        country: locale.country,
        language: locale.language,
      },
      sessionId: options.sessionId,
      bypassCache: options.bypassCache,
    });

    const aiMode: ParsedAiSurface = aiModeRes.ok
      ? parseAiMode(aiModeRes.data)
      : EMPTY_AI_SURFACE;

    const aiModeMeta: SurfaceExecutionMeta = {
      surface: "ai_mode",
      endpoint: "/google/ai_mode",
      status: aiModeRes.ok
        ? aiMode.answerText || aiMode.references.length > 0
          ? "OK"
          : "NOT_PRESENT"
        : "ERROR",
      httpStatus: aiModeRes.status,
      cacheHit: aiModeRes.cacheHit,
      estimatedCredits: aiModeRes.estimatedCredits,
      latencyMs: aiModeRes.latencyMs,
      note: aiModeRes.error,
    };

    return { aiModeRes, aiMode, aiModeMeta };
  })();

  const chatGptBranch = (async () => {
    const initialChatGptRes = await callScrapingdog({
      endpoint: "/chatgpt",
      params: {
        prompt: query,
        country: locale.chatgptCountry,
        web_search: "true",
      },
      sessionId: options.sessionId,
      bypassCache: options.bypassCache,
    });

    const initialChatGptParsed = initialChatGptRes.ok
      ? parseChatGpt(initialChatGptRes.data, [])
      : null;

    const shouldFallbackMinimalPrompt =
      (!initialChatGptRes.ok && initialChatGptRes.status === 400) ||
      (initialChatGptRes.ok &&
        !initialChatGptParsed?.assistantMarkdown &&
        initialChatGptRes.latencyMs < 15_000);

    let resolvedRes = initialChatGptRes;
    if (shouldFallbackMinimalPrompt) {
      const isHttp400 = !initialChatGptRes.ok && initialChatGptRes.status === 400;
      const fallbackRes = await callScrapingdog({
        endpoint: "/chatgpt",
        params: isHttp400
          ? { prompt: query }
          : {
              prompt: query,
              web_search: "true",
              country: locale.chatgptCountry,
            },
        sessionId: options.sessionId,
        bypassCache: options.bypassCache,
        timeoutMs: 25_000,
      });
      if (fallbackRes.ok) {
        resolvedRes = fallbackRes;
      }
    }

    const parsedAfterDog = resolvedRes.ok
      ? parseChatGpt(resolvedRes.data, [])
      : null;

    if (!parsedAfterDog?.assistantMarkdown && process.env.OPENAI_API_KEY?.trim()) {
      const openAiRes = await fetchOpenAiWebSearchFallback(
        query,
        locale.chatgptCountry,
      );
      if (openAiRes?.ok) return openAiRes;
      if (openAiRes?.error) {
        return {
          ...resolvedRes,
          error: `Scrapingdog /chatgpt returned empty conversation[] (OpenAI guest gate), and OpenAI fallback failed: ${openAiRes.error}`,
        };
      }
    }

    return resolvedRes;
  })();

  // Await Search + AI Overview + AI Mode (~10-16s) FIRST so speculative URL scraping
  // starts IMMEDIATELY while /chatgpt (~25-30s) finishes in parallel.
  const [gResult, mResult] = await Promise.all([googleBranch, aiModeBranch]);

  const partialSurfacesMeta: SurfaceExecutionMeta[] = [
    gResult.googleMeta,
    gResult.aioMeta,
    mResult.aiModeMeta,
  ];

  if (options.onSearchSurfacesReady) {
    options.onSearchSurfacesReady({
      query,
      country: locale.country,
      targetDomain,
      competitorDomain,
      google: gResult.parsedGoogle,
      aiOverview: gResult.aiOverview,
      aiMode: mResult.aiMode,
      chatGpt: {
        assistantMarkdown: "",
        extractedUrls: [],
        extractedDomains: [],
        mentions: [],
      },
      surfacesMeta: partialSurfacesMeta,
    });
  }

  const chatGptRes = await chatGptBranch;
  const surfacesMeta: SurfaceExecutionMeta[] = [...partialSurfacesMeta];

  // Collect candidate domains/brands across Google + AI surfaces for ChatGPT prose attribution.
  const candidateDomains = Array.from(
    new Set(
      [
        targetDomain,
        competitorDomain,
        ...gResult.parsedGoogle.organicResults.map((r) => r.domain),
        ...gResult.aiOverview.references.map((r) => r.domain),
        ...mResult.aiMode.references.map((r) => r.domain),
        ...gResult.parsedGoogle.discussionAndForums.map((f) => f.domain),
      ].filter(Boolean),
    ),
  );

  const chatGpt: ParsedChatGpt = chatGptRes.ok
    ? parseChatGpt(chatGptRes.data, candidateDomains)
    : {
        assistantMarkdown: "",
        extractedUrls: [],
        extractedDomains: [],
        mentions: [],
      };

  surfacesMeta.push({
    surface: "chatgpt",
    endpoint: "/chatgpt",
    status: chatGptRes.ok
      ? chatGpt.assistantMarkdown
        ? "OK"
        : "NOT_PRESENT"
      : "ERROR",
    httpStatus: chatGptRes.status,
    cacheHit: chatGptRes.cacheHit,
    estimatedCredits:
      chatGptRes.ok && !chatGpt.assistantMarkdown
        ? 0
        : chatGptRes.estimatedCredits,
    latencyMs: chatGptRes.latencyMs,
    note:
      chatGptRes.error ??
      (chatGptRes.ok && !chatGpt.assistantMarkdown
        ? "Scrapingdog /chatgpt guest browser hit chatgpt.com's 'Sign in to continue / Web search blocked' wall and returned empty conversation[]. Retry or add OPENAI_API_KEY in .env.local for guaranteed live web-search answers."
        : undefined),
  });

  return {
    query,
    country: locale.country,
    targetDomain,
    competitorDomain,
    google: gResult.parsedGoogle,
    aiOverview: gResult.aiOverview,
    aiMode: mResult.aiMode,
    chatGpt,
    surfacesMeta,
    ...(options.includeRaw
      ? {
          rawPayloads: {
            google: gResult.googleRes.data,
            aiOverview: gResult.rawAiOverview,
            aiMode: mResult.aiModeRes.data,
            chatGpt: chatGptRes.data,
          },
        }
      : {}),
  };
}

function unwrapGoogleRedirectUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.hostname.includes("google.") &&
      parsed.pathname === "/url"
    ) {
      const target =
        parsed.searchParams.get("q") ?? parsed.searchParams.get("url");
      if (target && /^https?:\/\//i.test(target)) {
        return target;
      }
      return null;
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

/**
 * Scrapes clean Markdown for up to 2 URLs using `dynamic=false` (1 credit),
 * escalating once to `dynamic=true` (5 credits) only when static Markdown < 400 chars.
 */
export async function scrapeMarkdownPageWithFallback(options: {
  url: string;
  role: "target" | "winner" | "rival";
  sessionId?: string;
  bypassCache?: boolean;
  allowDirectFallback?: boolean;
}): Promise<ScrapedPageResult | null> {
  const rawTrimmed = options.url.trim();
  if (!rawTrimmed) return null;

  const surface: SurfaceExecutionMeta["surface"] =
    options.role === "target"
      ? "scrape_target"
      : options.role === "rival"
        ? "scrape_rival"
        : "scrape_winner";

  const cleanUrl = unwrapGoogleRedirectUrl(rawTrimmed);
  if (!cleanUrl) {
    return {
      url: rawTrimmed,
      domain: normalizeDomain(rawTrimmed),
      markdown: "",
      scrapeMode: "static",
      meta: {
        surface,
        endpoint: "/scrape?dynamic=false",
        status: "SKIPPED",
        httpStatus: 204,
        cacheHit: false,
        estimatedCredits: 0,
        latencyMs: 0,
        note: "Skipped opaque google.com/url redirect link.",
      },
    };
  }

  const staticRes = await callScrapingdog({
    endpoint: "/scrape",
    params: {
      url: cleanUrl,
      dynamic: "false",
      formats: "markdown",
    },
    expectText: true,
    timeoutMs: 11_000,
    sessionId: options.sessionId,
    bypassCache: options.bypassCache,
  });

  const staticMd = (staticRes.rawText ?? "").trim();
  if (staticRes.ok && staticMd.length >= 400) {
    return {
      url: cleanUrl,
      domain: normalizeDomain(cleanUrl),
      markdown: staticMd,
      scrapeMode: "static",
      meta: {
        surface,
        endpoint: "/scrape (dynamic=false)",
        status: "OK",
        httpStatus: staticRes.status,
        cacheHit: staticRes.cacheHit,
        estimatedCredits: staticRes.estimatedCredits,
        latencyMs: staticRes.latencyMs,
      },
    };
  }

  // Only escalate to dynamic headless render if static HTML returned thin SPA (<400 chars);
  // never burn another 13-31s retrying hosts that returned 400/403/404/410 or timed out.
  if (!staticRes.ok) {
    if (staticMd.length >= 80) {
      return {
        url: cleanUrl,
        domain: normalizeDomain(cleanUrl),
        markdown: staticMd,
        scrapeMode: "static",
        meta: {
          surface,
          endpoint: "/scrape (dynamic=false partial)",
          status: "OK",
          httpStatus: staticRes.status,
          cacheHit: staticRes.cacheHit,
          estimatedCredits: staticRes.estimatedCredits,
          latencyMs: staticRes.latencyMs,
        },
      };
    }
    if (options.allowDirectFallback) {
      const direct = await fetchDirectHtmlAsMarkdown(cleanUrl);
      if (direct.ok && direct.markdown.length >= 80) {
        return {
          url: direct.finalUrl,
          domain: normalizeDomain(direct.finalUrl) || normalizeDomain(cleanUrl),
          markdown: direct.markdown,
          scrapeMode: "direct_fetch",
          meta: {
            surface,
            endpoint: "/scrape (direct SSRF-safe fallback)",
            status: "OK",
            httpStatus: 200,
            cacheHit: false,
            estimatedCredits: 0,
            latencyMs: staticRes.latencyMs + direct.latencyMs,
            note: `Recovered via direct HTTP fetch after Scrapingdog HTTP ${staticRes.status}.`,
          },
        };
      }
      return {
        url: cleanUrl,
        domain: normalizeDomain(cleanUrl),
        markdown: "",
        scrapeMode: "static",
        meta: {
          surface,
          endpoint: "/scrape (dynamic=false)",
          status: "ERROR",
          httpStatus: staticRes.status,
          cacheHit: staticRes.cacheHit,
          estimatedCredits: 0,
          latencyMs: staticRes.latencyMs + direct.latencyMs,
          note:
            direct.error ||
            staticRes.error ||
            `HTTP ${staticRes.status} on ${cleanUrl}. Check domain TLD or firewall.`,
        },
      };
    }

    return {
      url: cleanUrl,
      domain: normalizeDomain(cleanUrl),
      markdown: "",
      scrapeMode: "static",
      meta: {
        surface,
        endpoint: "/scrape (dynamic=false)",
        status: "ERROR",
        httpStatus: staticRes.status,
        cacheHit: staticRes.cacheHit,
        estimatedCredits: 0,
        latencyMs: staticRes.latencyMs,
        note: staticRes.error ?? "Static scrape failed; skipped redundant headless retry.",
      },
    };
  }

  // Single dynamic escalation strictly for valid HTTP 200 thin/JS-rendered pages (<400 chars).
  const dynamicRes = await callScrapingdog({
    endpoint: "/scrape",
    params: {
      url: cleanUrl,
      dynamic: "true",
      formats: "markdown",
    },
    expectText: true,
    timeoutMs: 13_000,
    sessionId: options.sessionId,
    bypassCache: options.bypassCache,
  });

  const dynamicMd = (dynamicRes.rawText ?? "").trim();
  const chosenMd = dynamicMd.length >= staticMd.length ? dynamicMd : staticMd;
  const succeeded = dynamicRes.ok || staticRes.ok;

  if (!succeeded || !chosenMd) {
    return {
      url: cleanUrl,
      domain: normalizeDomain(cleanUrl),
      markdown: "",
      scrapeMode: "dynamic_fallback",
      meta: {
        surface,
        endpoint: "/scrape (dynamic=true)",
        status: "ERROR",
        httpStatus: dynamicRes.status || staticRes.status,
        cacheHit: dynamicRes.cacheHit,
        estimatedCredits:
          staticRes.estimatedCredits + dynamicRes.estimatedCredits,
        latencyMs: staticRes.latencyMs + dynamicRes.latencyMs,
        note: dynamicRes.error ?? staticRes.error ?? "Empty scrape response.",
      },
    };
  }

  return {
    url: cleanUrl,
    domain: normalizeDomain(cleanUrl),
    markdown: chosenMd,
    scrapeMode: "dynamic_fallback",
    meta: {
      surface,
      endpoint: dynamicRes.ok
        ? "/scrape (dynamic=true escalation)"
        : "/scrape (static fallback after dynamic error)",
      status: "OK",
      httpStatus: dynamicRes.ok ? dynamicRes.status : staticRes.status,
      cacheHit: dynamicRes.ok ? dynamicRes.cacheHit : staticRes.cacheHit,
      estimatedCredits:
        staticRes.estimatedCredits + dynamicRes.estimatedCredits,
      latencyMs: staticRes.latencyMs + dynamicRes.latencyMs,
      note: dynamicRes.ok
        ? "Escalated from thin (<400 chars) static Markdown."
        : `Dynamic escalation failed (${dynamicRes.error ?? `HTTP ${dynamicRes.status}`}); returned thin (<400 chars) static Markdown.`,
    },
  };
}

function htmlToCleanMarkdown(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i) ||
    html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["']/i);

  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<aside[\s\S]*?<\/aside>/gi, " ")
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n\n# $1\n\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n\n## $1\n\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n\n### $1\n\n")
    .replace(/<tr[^>]*>([\s\S]*?)<\/tr>/gi, "\n|$1")
    .replace(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi, " $1 |")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\n- $1")
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, "\n\n$1\n\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Insert valid Markdown `| --- |` separator rows after the header row of each extracted table.
  const lines = stripped.split("\n");
  const withTableSeparators: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    withTableSeparators.push(line);
    const prevLine = i > 0 ? lines[i - 1].trim() : "";
    const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : "";
    if (
      line.startsWith("|") &&
      line.endsWith("|") &&
      !prevLine.startsWith("|") &&
      nextLine.startsWith("|") &&
      !/^\|[\s:-]+\|/.test(nextLine)
    ) {
      const colCount = Math.max(1, line.slice(1, -1).split("|").length);
      withTableSeparators.push(`| ${Array(colCount).fill("---").join(" | ")} |`);
    }
  }
  const cleaned = withTableSeparators.join("\n").trim();

  const headerParts: string[] = [];
  if (titleMatch?.[1]) headerParts.push(`# ${titleMatch[1].replace(/\s+/g, " ").trim()}`);
  if (descMatch?.[1]) headerParts.push(descMatch[1].replace(/\s+/g, " ").trim());
  return [...headerParts, cleaned].filter(Boolean).join("\n\n").slice(0, 24_000);
}

async function fetchDirectHtmlAsMarkdown(url: string): Promise<{
  ok: boolean;
  finalUrl: string;
  markdown: string;
  latencyMs: number;
  error?: string;
}> {
  const started = Date.now();
  try {
    let currentUrl = url;
    let res: Response | null = null;
    const maxRedirects = 3;

    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      const safeCheck = await validateSafePublicUrl(currentUrl);
      if (!safeCheck.ok) {
        return {
          ok: false,
          finalUrl: currentUrl,
          markdown: "",
          latencyMs: Date.now() - started,
          error: safeCheck.reason,
        };
      }

      res = await fetch(safeCheck.url.toString(), {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(4_500),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; ZeroCiteAuditBot/1.0; +https://github.com/SynthesisxLabs/CiteDiff)",
          Accept: "text/html,application/xhtml+xml",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hop === maxRedirects) {
          return {
            ok: false,
            finalUrl: currentUrl,
            markdown: "",
            latencyMs: Date.now() - started,
            error: `Blocked or excessive HTTP ${res.status} redirect from ${currentUrl}.`,
          };
        }
        currentUrl = new URL(location, safeCheck.url).toString();
        continue;
      }

      break;
    }

    if (!res) {
      return {
        ok: false,
        finalUrl: currentUrl,
        markdown: "",
        latencyMs: Date.now() - started,
        error: `No response received from ${currentUrl}.`,
      };
    }

    const finalUrl = res.url || currentUrl;
    if (!res.ok) {
      return {
        ok: false,
        finalUrl,
        markdown: "",
        latencyMs: Date.now() - started,
        error: `Direct HTTP ${res.status} from ${finalUrl} (verify domain TLD or bot block).`,
      };
    }
    const html = await res.text();
    const markdown = htmlToCleanMarkdown(html);
    return {
      ok: markdown.length >= 80,
      finalUrl,
      markdown,
      latencyMs: Date.now() - started,
      ...(markdown.length < 80
        ? { error: `Empty or JS-only HTML returned from ${finalUrl}.` }
        : {}),
    };
  } catch (err) {
    return {
      ok: false,
      finalUrl: url,
      markdown: "",
      latencyMs: Date.now() - started,
      error: `Unreachable host ${url} (${err instanceof Error ? err.message : "network error"}). Check domain spelling or TLD (e.g. .com vs .in).`,
    };
  }
}

/**
 * Fallback to OpenAI's official Responses API with `web_search_preview` when `OPENAI_API_KEY`
 * is set and Scrapingdog `/chatgpt` hits chatgpt.com's logged-out guest wall.
 */
async function fetchOpenAiWebSearchFallback(
  query: string,
  countryCode: string,
): Promise<ScrapingdogCallResult | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  const startedAt = Date.now();
  try {
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: AbortSignal.timeout(20_000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        tools: [
          {
            type: "web_search_preview",
            user_location: {
              type: "approximate",
              country: countryCode,
            },
          },
        ],
        input: query,
      }),
    });

    const latencyMs = Date.now() - startedAt;
    if (!res.ok) {
      let detail = `OpenAI HTTP ${res.status}`;
      try {
        const errPayload = (await res.json()) as {
          error?: { message?: string; code?: string };
        };
        const code = errPayload.error?.code ? ` (${errPayload.error.code})` : "";
        const msg = errPayload.error?.message ? `: ${errPayload.error.message}` : "";
        detail = `OpenAI HTTP ${res.status}${code}${msg}`;
      } catch {
        // Ignore unparseable error body
      }
      return {
        ok: false,
        status: res.status,
        cacheHit: false,
        estimatedCredits: 0,
        latencyMs,
        data: null,
        error: detail,
      };
    }

    const payload = (await res.json()) as Record<string, unknown>;
    const textChunks: string[] = [];
    const citationLinks: string[] = [];

    if (typeof payload.output_text === "string" && payload.output_text.trim()) {
      textChunks.push(payload.output_text.trim());
    }
    if (Array.isArray(payload.output)) {
      for (const item of payload.output) {
        if (!item || typeof item !== "object") continue;
        const contents = (item as Record<string, unknown>).content;
        if (!Array.isArray(contents)) continue;
        for (const block of contents) {
          if (!block || typeof block !== "object") continue;
          const b = block as Record<string, unknown>;
          if (typeof b.text === "string" && b.text.trim() && textChunks.length === 0) {
            textChunks.push(b.text.trim());
          }
          if (Array.isArray(b.annotations)) {
            for (const ann of b.annotations) {
              if (ann && typeof ann === "object") {
                const a = ann as Record<string, unknown>;
                if (typeof a.url === "string" && a.url.startsWith("http")) {
                  const title =
                    typeof a.title === "string" && a.title.trim()
                      ? a.title.trim()
                      : a.url;
                  citationLinks.push(`[${title}](${a.url})`);
                }
              }
            }
          }
        }
      }
    }

    const answerBody = textChunks.join("\n\n").trim();
    if (!answerBody) return null;

    const sourcesFooter =
      citationLinks.length > 0
        ? `\n\nSources:\n${Array.from(new Set(citationLinks)).join("\n")}`
        : "";
    const fullMarkdown = `${answerBody}${sourcesFooter}`;

    return {
      ok: true,
      status: 200,
      cacheHit: false,
      estimatedCredits: 0,
      latencyMs,
      data: {
        conversation: [
          { role: "user", content: query },
          { role: "assistant", content: answerBody },
        ],
        markdown: `${query}\n\n${fullMarkdown}`,
        fallbackProvider: "openai_responses_web_search",
      },
      error:
        "Served via official OpenAI Responses web_search_preview fallback (Scrapingdog guest session was blocked).",
    };
  } catch {
    return null;
  }
}
