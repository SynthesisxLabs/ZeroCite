import type { AuditReportPayload } from "@/lib/geo/types";

export interface CacheEntryRow {
  cache_key: string;
  endpoint: string;
  params_json: string;
  response_body: string;
  content_type: string;
  status_code: number;
  credits_estimated: number;
  created_at: number;
  expires_at?: number | null;
}

export interface TelemetryLogRow {
  id: number;
  session_id: string | null;
  workspace_id?: string | null;
  endpoint: string;
  params_summary: string;
  cache_hit: number;
  estimated_credits: number;
  latency_ms: number;
  status_code: number;
  created_at: number;
}

export interface TelemetrySummary {
  logs: TelemetryLogRow[];
  totalLiveCreditsSpent: number;
  totalCreditsSavedByCache: number;
  cacheHitCount: number;
  liveCallCount: number;
  storageBackend: "supabase" | "memory";
}

export interface AuditRunRecord {
  id?: string;
  auditId: string;
  userId: string | null;
  workspaceId?: string | null;
  workspaceKey: string | null;
  query: string;
  targetDomain: string | null;
  competitorDomain: string | null;
  country: string;
  mode: "cached" | "live";
  overlapPercent: number;
  paradoxDomain: string | null;
  targetScore: number | null;
  winnerScore: number | null;
  totalEstimatedCredits: number;
  totalCacheSavedCredits: number;
  report: AuditReportPayload;
  createdAt: string;
}

export type BillingOrderStatus = "created" | "paid" | "cancelled" | "expired";
export type SubscriptionPlan = "free" | "pro" | "agency";

export interface BillingOrderRecord {
  id?: string;
  userId: string | null;
  workspaceId?: string | null;
  workspaceKey: string | null;
  paymentLinkId: string;
  referenceId: string;
  plan: Exclude<SubscriptionPlan, "free">;
  amount: number;
  currency: string;
  status: BillingOrderStatus;
  shortUrl: string | null;
  razorpayPaymentId: string | null;
  razorpayEventId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionRecord {
  subscriberKey: string;
  userId: string | null;
  workspaceId?: string | null;
  customerEmail: string | null;
  plan: SubscriptionPlan;
  monthlyCreditQuota: number;
  creditsUsedThisPeriod: number;
  cachedAuditsUsed?: number;
  paymentLinkId: string | null;
  status: "active" | "cancelled" | "expired" | "past_due";
  validUntil: string | null;
  updatedAt: string;
}

export interface CachedQuotaResult {
  allowed: boolean;
  plan: SubscriptionPlan;
  cachedUsed: number;
  remainingCached: number;
}

export interface WorkspaceRecord {
  id: string;
  slug: string;
  name: string;
  ownerId: string;
  role: "owner" | "admin" | "member";
  createdAt: string;
}

export interface CreditConsumptionResult {
  allowed: boolean;
  plan: SubscriptionPlan;
  monthlyCreditQuota: number;
  creditsUsedThisPeriod: number;
  remainingCredits: number;
}

export interface ScheduledMonitorRecord {
  id: string;
  userId: string | null;
  workspaceId?: string | null;
  subscriberKey: string;
  query: string;
  targetDomain: string | null;
  competitorDomain: string | null;
  country: string;
  cadence: "daily" | "weekly";
  enabled: boolean;
  lastRunAt: string | null;
  lastSignalScore: number | null;
  createdAt: string;
}

export interface ApiKeyRecord {
  id: string;
  workspaceId: string;
  createdBy: string | null;
  name: string;
  keyPrefix: string;
  keyHash: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface MemoryStoreState {
  cacheEntries: Map<string, CacheEntryRow>;
  telemetryLogs: TelemetryLogRow[];
  nextLogId: number;
  auditRuns: Map<string, AuditRunRecord>;
  billingOrders: Map<string, BillingOrderRecord>;
  processedEventIds: Set<string>;
  subscriptions: Map<string, SubscriptionRecord>;
  scheduledMonitors: Map<string, ScheduledMonitorRecord>;
  apiKeys: Map<string, ApiKeyRecord>;
  workspaces: Map<string, WorkspaceRecord>;
  rateLimits: Map<string, number[]>;
}

const globalStoreRef = globalThis as typeof globalThis & {
  __zeroCiteMemoryStore?: MemoryStoreState;
};

function createEmptyMemoryStore(): MemoryStoreState {
  return {
    cacheEntries: new Map(),
    telemetryLogs: [],
    nextLogId: 1,
    auditRuns: new Map(),
    billingOrders: new Map(),
    processedEventIds: new Set(),
    subscriptions: new Map(),
    scheduledMonitors: new Map(),
    apiKeys: new Map(),
    workspaces: new Map(),
    rateLimits: new Map(),
  };
}

export function getMemoryStore(): MemoryStoreState {
  if (!globalStoreRef.__zeroCiteMemoryStore) {
    globalStoreRef.__zeroCiteMemoryStore = createEmptyMemoryStore();
  }
  return globalStoreRef.__zeroCiteMemoryStore;
}

/**
 * Resets the process-local store cleanly for deterministic Vitest suites.
 */
export function resetStoreForTests(): void {
  globalStoreRef.__zeroCiteMemoryStore = createEmptyMemoryStore();
}
