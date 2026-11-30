export type ScrapingdogEndpoint =
  | "/google"
  | "/google/ai_overview"
  | "/google/ai_mode"
  | "/google_images"
  | "/google_videos"
  | "/chatgpt"
  | "/scrape"
  | "/account";

export interface GoogleImageResultItem {
  title: string;
  image: string;
  source: string;
  original: string;
  link: string;
  originalHeight?: number;
  originalWidth?: number;
  originalSize?: string;
  knowMoreLink?: string;
  rank: number;
  isProduct?: boolean;
  isLicensable?: boolean;
  isVideo?: boolean;
}

export interface GoogleVideoResultItem {
  title: string;
  link: string;
  thumbnail?: string;
  duration?: string;
}

export interface StudioScrapePayload {
  url: string;
  html: string;
  markdown: string;
  links: string[];
  images: string[];
  summary: string;
  rawJson: Record<string, unknown>;
}

export interface CallScrapingdogOptions {
  endpoint: ScrapingdogEndpoint;
  params?: Record<string, string | number | boolean | undefined | null>;
  /** Override direct URL for pre-parameterized ai_overview.scrapingdog_link. */
  directUrl?: string;
  sessionId?: string;
  bypassCache?: boolean;
  cacheMaxAgeMs?: number;
  expectText?: boolean;
  timeoutMs?: number;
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
