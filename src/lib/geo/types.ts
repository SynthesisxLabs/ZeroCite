export type SupportedCountry = "in" | "us" | "uk";

export type AuditScope = "compare" | "single" | "query";

export type SurfaceStatus = "OK" | "NOT_PRESENT" | "ERROR" | "SKIPPED";

export interface OrganicResultItem {
  rank: number;
  title: string;
  link: string;
  displayedLink?: string;
  snippet: string;
  domain: string;
}

export interface ForumDiscussionItem {
  title: string;
  link: string;
  source: string;
  snippet: string;
  domain: string;
  extensions: string[];
  date?: string;
  comments?: number;
}

export interface PeopleAlsoAskItem {
  question: string;
  snippet: string;
  title?: string;
  link?: string;
  domain?: string;
}

export interface ShoppingOfferItem {
  surface: "google_inline" | "google_ai_mode";
  position?: number;
  title: string;
  price: string;
  extractedPrice?: number;
  source: string;
  link?: string;
  domain?: string;
  rating?: number;
  reviews?: number;
  missingAttributes: string[];
}

export interface AiReferenceItem {
  index: number;
  title: string;
  link: string;
  snippet: string;
  source: string;
  domain: string;
  favicon?: string;
  thumbnail?: string;
}

export interface AnswerBoxItem {
  type?: string;
  title?: string;
  answer?: string;
  snippet?: string;
  link?: string;
  domain?: string;
}

export interface ParsedGoogleSearch {
  organicResults: OrganicResultItem[];
  discussionAndForums: ForumDiscussionItem[];
  peopleAlsoAsk: PeopleAlsoAskItem[];
  inlineShopping: ShoppingOfferItem[];
  inlineAiOverview: ParsedAiSurface | null;
  aiOverviewTriggerUrl?: string;
  answerBox?: AnswerBoxItem | null;
}

export interface ParsedAiSurface {
  answerText: string;
  references: AiReferenceItem[];
  shoppingResults: ShoppingOfferItem[];
  inlineImagesCount: number;
  inlineVideosCount: number;
}

export interface ChatGptMention {
  domain: string;
  matchedBy: "url" | "brand";
  matchedTerm: string;
  snippet: string;
  sentiment?: "positive" | "neutral" | "negative";
}

export interface ParsedChatGpt {
  assistantMarkdown: string;
  extractedUrls: string[];
  extractedDomains: string[];
  mentions: ChatGptMention[];
}

export interface SurfaceExecutionMeta {
  surface:
    | "google"
    | "ai_overview"
    | "ai_mode"
    | "chatgpt"
    | "scrape_target"
    | "scrape_rival"
    | "scrape_winner";
  endpoint: string;
  status: SurfaceStatus;
  httpStatus: number;
  cacheHit: boolean;
  estimatedCredits: number;
  latencyMs: number;
  note?: string;
}

export interface DomainMatrixRow {
  domain: string;
  organicRank: number | null;
  organicUrl: string | null;
  organicTitle: string | null;
  aiOverviewCited: boolean;
  aiOverviewIndexes: number[];
  aiOverviewUrls: string[];
  aiModeCited: boolean;
  aiModeIndexes: number[];
  aiModeUrls: string[];
  chatGptMentioned: boolean;
  chatGptMatchType: "url" | "brand" | null;
  aiSurfaceCount: number;
  isForumHijacker: boolean;
  statusTag: "PARADOX" | "AI_WINNER_UNDERDOG" | "BALANCED" | "FORUM_HIJACKER" | "ORGANIC_ONLY";
  pawcShare?: number;
  mrr?: number;
}

export interface RivalScorecard {
  benchmarkMode?: "explicit_rival" | "auto_ai_leader" | "query_discovery";
  targetDomain: string;
  competitorDomain: string;
  targetOrganicRank: number | null;
  competitorOrganicRank: number | null;
  targetAiHits: number;
  competitorAiHits: number;
  surfaces: Array<{
    surface: "Google Organic" | "Google AI Overview" | "Google AI Mode" | "ChatGPT";
    targetWins: string;
    competitorWins: string;
    winner: "target" | "competitor" | "tie" | "none";
  }>;
  stolenSurfaces: string[];
}

export type SignalId =
  | "direct_answer_lead"
  | "comparison_table"
  | "numerical_density"
  | "freshness_markers"
  | "paa_alignment"
  | "attribution_schema";

export interface SignalScoreDetail {
  id: SignalId;
  label: string;
  passed: boolean;
  points: 0 | 1;
  evidence: string;
  recommendation: string;
}

export interface PageGeoAnalysis {
  role: "target" | "winner" | "rival";
  url: string;
  domain: string;
  scrapeMode: "static" | "dynamic_fallback" | "snapshot" | "direct_fetch";
  markdownLength: number;
  wordCount: number;
  excerpt: string;
  totalScore: number;
  maxScore: 6;
  citeScore?: number;
  uniqueQuantCount?: number;
  signals: SignalScoreDetail[];
}

export interface PassageDiffResult {
  targetPage: PageGeoAnalysis | null;
  rivalPage?: PageGeoAnalysis | null;
  winnerPage: PageGeoAnalysis | null;
  scoreGap: number;
  simulatedAfterScore: number;
  simulatedAfterCiteScore?: number;
  citeScoreGain?: number;
  missingSignalsForTarget: SignalId[];
  markdownPatch: string;
  jsonLdPatch: string;
  jsonLdType: "Product" | "FAQPage";
  jsonLdNote: string;
  agentPrompt: string;
}

export interface PreviewSurfaceData {
  organicResults: Array<{
    rank: number;
    title: string;
    link: string;
    displayedLink?: string;
    snippet: string;
    domain: string;
  }>;
  aiOverviewRefs: Array<{
    index: number;
    title: string;
    link: string;
    source: string;
    snippet?: string;
    domain: string;
  }>;
  aiModeRefs: Array<{
    index: number;
    title: string;
    link: string;
    source: string;
    snippet?: string;
    domain: string;
  }>;
  chatGptMatches: Array<{
    domain: string;
    matchType: "url" | "brand";
    matchedTerm: string;
  }>;
}

export interface RawSurfacePayloads {
  google?: unknown;
  aiOverview?: unknown;
  aiMode?: unknown;
  chatGpt?: unknown;
  targetMarkdown?: { url: string; content: string } | null;
  rivalMarkdown?: { url: string; content: string } | null;
  winnerMarkdown?: { url: string; content: string } | null;
}

export interface QuantitativeAuditMetrics {
  targetCiteScore: number | null;
  rivalCiteScore?: number | null;
  winnerCiteScore: number | null;
  simulatedCiteScore: number | null;
  targetScrapeError?: string | null;
  rivalScrapeError?: string | null;
  targetPawcPercent: number;
  rivalPawcPercent: number;
  winnerPawcPercent: number;
  targetMrr: number;
  rivalMrr?: number;
  winnerMrr: number;
  positiveMentionRatio: number;
}

export interface AuditReportPayload {
  auditId: string;
  auditScope?: AuditScope;
  mode: "cached" | "live";
  query: string;
  country: SupportedCountry;
  targetDomain?: string;
  competitorDomain?: string;
  answerBox?: AnswerBoxItem | null;
  generatedAt: number;
  overlapPercent: number;
  topParadoxDomain: DomainMatrixRow | null;
  topAiWinnerDomain: DomainMatrixRow | null;
  matrix: DomainMatrixRow[];
  forums: ForumDiscussionItem[];
  peopleAlsoAsk: PeopleAlsoAskItem[];
  shoppingOffers: ShoppingOfferItem[];
  rivalScorecard: RivalScorecard | null;
  aiOverviewAnswer: string;
  aiModeAnswer: string;
  chatGptAnswer: string;
  preview: PreviewSurfaceData;
  rawPayloads?: RawSurfacePayloads;
  passageDiff: PassageDiffResult;
  quantitativeMetrics?: QuantitativeAuditMetrics;
  surfacesMeta: SurfaceExecutionMeta[];
  totalEstimatedCredits: number;
  totalCacheSavedCredits: number;
  exportedMarkdown: string;
}
