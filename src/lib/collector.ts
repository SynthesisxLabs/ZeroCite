import { callScrapingdog } from "@/lib/scrapingdog";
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
  scrapeMode: "static" | "dynamic_fallback";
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
}): Promise<CollectedFourSurfaces> {
  const locale = resolveCountryConfig(options.country);
  const query = options.query.trim();
  const targetDomain = normalizeDomain(options.targetDomain);
  const competitorDomain = normalizeDomain(options.competitorDomain);
  const surfacesMeta: SurfaceExecutionMeta[] = [];

  // Run primary search, AI Mode, and ChatGPT concurrently (capped at max 3 by client semaphore).
  const [googleRes, aiModeRes, initialChatGptRes] = await Promise.all([
    callScrapingdog({
      endpoint: "/google",
      params: {
        query,
        country: locale.country,
        domain: locale.googleDomain,
        advance_search: "true",
      },
      sessionId: options.sessionId,
      bypassCache: options.bypassCache,
    }),
    callScrapingdog({
      endpoint: "/google/ai_mode",
      params: {
        query,
        country: locale.country,
        language: locale.language,
      },
      sessionId: options.sessionId,
      bypassCache: options.bypassCache,
    }),
    callScrapingdog({
      endpoint: "/chatgpt",
      params: {
        prompt: query,
        country: locale.chatgptCountry,
        web_search: "true",
      },
      sessionId: options.sessionId,
      bypassCache: options.bypassCache,
    }),
  ]);

  // Graceful fallback if optional `/chatgpt` params return HTTP 400 or an empty conversation[].
  const initialChatGptParsed = initialChatGptRes.ok
    ? parseChatGpt(initialChatGptRes.data, [])
    : null;
  const shouldRetryChatGpt =
    (!initialChatGptRes.ok && initialChatGptRes.status === 400) ||
    (initialChatGptRes.ok && !initialChatGptParsed?.assistantMarkdown);

  const chatGptRes = shouldRetryChatGpt
    ? await callScrapingdog({
        endpoint: "/chatgpt",
        params: { prompt: query },
        sessionId: options.sessionId,
        bypassCache: options.bypassCache,
      })
    : initialChatGptRes;

  surfacesMeta.push({
    surface: "google",
    endpoint: "/google",
    status: googleRes.ok ? "OK" : "ERROR",
    httpStatus: googleRes.status,
    cacheHit: googleRes.cacheHit,
    estimatedCredits: googleRes.estimatedCredits,
    latencyMs: googleRes.latencyMs,
    note: googleRes.error,
  });

  const parsedGoogle = googleRes.ok
    ? parseGoogleSearch(googleRes.data)
    : {
        organicResults: [],
        discussionAndForums: [],
        peopleAlsoAsk: [],
        inlineShopping: [],
        inlineAiOverview: null,
      };

  // Resolve `/google/ai_overview` immediately in the same request turn (<2 min TTL!).
  let aiOverview: ParsedAiSurface = EMPTY_AI_SURFACE;
  let rawAiOverview: unknown = null;
  if (parsedGoogle.inlineAiOverview) {
    aiOverview = parsedGoogle.inlineAiOverview;
    surfacesMeta.push({
      surface: "ai_overview",
      endpoint: "/google/ai_overview",
      status: "OK",
      httpStatus: 200,
      cacheHit: googleRes.cacheHit,
      estimatedCredits: 0,
      latencyMs: 0,
      note: "Inline inside /google response",
    });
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
    surfacesMeta.push({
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
    });
  } else {
    surfacesMeta.push({
      surface: "ai_overview",
      endpoint: "/google/ai_overview",
      status: "NOT_PRESENT",
      httpStatus: 204,
      cacheHit: false,
      estimatedCredits: 0,
      latencyMs: 0,
      note: "Google SERP did not trigger an AI Overview for this prompt.",
    });
  }

  const aiMode: ParsedAiSurface = aiModeRes.ok
    ? parseAiMode(aiModeRes.data)
    : EMPTY_AI_SURFACE;

  surfacesMeta.push({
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
  });

  // Collect candidate domains/brands across Google + AI surfaces for ChatGPT prose attribution.
  const candidateDomains = Array.from(
    new Set(
      [
        targetDomain,
        competitorDomain,
        ...parsedGoogle.organicResults.map((r) => r.domain),
        ...aiOverview.references.map((r) => r.domain),
        ...aiMode.references.map((r) => r.domain),
        ...parsedGoogle.discussionAndForums.map((f) => f.domain),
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
    estimatedCredits: chatGptRes.estimatedCredits,
    latencyMs: chatGptRes.latencyMs,
    note:
      chatGptRes.error ??
      (chatGptRes.ok && !chatGpt.assistantMarkdown
        ? "Upstream /chatgpt returned HTTP 200 with an empty conversation[]."
        : undefined),
  });

  return {
    query,
    country: locale.country,
    targetDomain,
    competitorDomain,
    google: parsedGoogle,
    aiOverview,
    aiMode,
    chatGpt,
    surfacesMeta,
    ...(options.includeRaw
      ? {
          rawPayloads: {
            google: googleRes.data,
            aiOverview: rawAiOverview,
            aiMode: aiModeRes.data,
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
  role: "target" | "winner";
  sessionId?: string;
  bypassCache?: boolean;
}): Promise<ScrapedPageResult | null> {
  const rawTrimmed = options.url.trim();
  if (!rawTrimmed) return null;

  const surface: SurfaceExecutionMeta["surface"] =
    options.role === "target" ? "scrape_target" : "scrape_winner";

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

  // Single dynamic escalation only for thin/JS-rendered pages (<400 chars).
  const dynamicRes = await callScrapingdog({
    endpoint: "/scrape",
    params: {
      url: cleanUrl,
      dynamic: "true",
      formats: "markdown",
    },
    expectText: true,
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
      endpoint: "/scrape (dynamic=true escalation)",
      status: "OK",
      httpStatus: dynamicRes.status,
      cacheHit: dynamicRes.cacheHit,
      estimatedCredits:
        staticRes.estimatedCredits + dynamicRes.estimatedCredits,
      latencyMs: staticRes.latencyMs + dynamicRes.latencyMs,
      note: "Escalated from thin (<400 chars) static Markdown.",
    },
  };
}
