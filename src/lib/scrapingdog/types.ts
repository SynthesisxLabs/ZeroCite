export type ScrapingdogEndpoint =
  | "/google"
  | "/google/ai_overview"
  | "/google/ai_mode"
  | "/chatgpt"
  | "/scrape"
  | "/account";

export interface CallScrapingdogOptions {
  endpoint: ScrapingdogEndpoint;
  params?: Record<string, string | number | boolean | undefined | null>;
  /** Override direct URL for pre-parameterized ai_overview.scrapingdog_link. */
  directUrl?: string;
  sessionId?: string;
  bypassCache?: boolean;
  cacheMaxAgeMs?: number;
  expectText?: boolean;
}

export interface ScrapingdogCallResult<T = unknown> {
  ok: boolean;
  status: number;
  cacheHit: boolean;
  estimatedCredits: number;
  latencyMs: number;
  data: T | null;
  rawText?: string;
  error?: string;
  errorCode?:
    | "MISSING_API_KEY"
    | "BLOCKED_ENDPOINT"
    | "BAD_REQUEST"
    | "UNAUTHORIZED"
    | "PLAN_FORBIDDEN"
    | "NO_CONTENT"
    | "RATE_LIMITED"
    | "QUEUED_TIMEOUT"
    | "TIMEOUT"
    | "NETWORK_ERROR"
    | "UPSTREAM_ERROR";
}

export interface SanitizedAccountTelemetry {
  configured: boolean;
  remainingCredits: number | null;
  requestLimit: number | null;
  requestUsed: number | null;
  threadCount: number | null;
  concurrency_limit: number | null;
  pack: string | null;
  validity: number | null;
  cachedAt: number;
  cacheHit: boolean;
  error?: string;
}
