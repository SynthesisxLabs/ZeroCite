import type { AuditReportPayload } from "@/lib/geo/types";
import { getSupabaseAdminClient, type Json } from "@/lib/supabase";

export interface CacheEntryRow {
  cache_key: string;
  endpoint: string;
  params_json: string;
  response_body: string;
  content_type: string;
  status_code: number;
  credits_estimated: number;
  created_at: number;
}

export interface TelemetryLogRow {
  id: number;
  session_id: string | null;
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
  customerEmail: string | null;
  plan: SubscriptionPlan;
  monthlyCreditQuota: number;
  creditsUsedThisPeriod: number;
  paymentLinkId: string | null;
  status: "active" | "cancelled" | "expired" | "past_due";
  validUntil: string | null;
  updatedAt: string;
}

export interface ScheduledMonitorRecord {
  id: string;
  userId: string | null;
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

interface MemoryStoreState {
  cacheEntries: Map<string, CacheEntryRow>;
  telemetryLogs: TelemetryLogRow[];
  nextLogId: number;
  auditRuns: Map<string, AuditRunRecord>;
  billingOrders: Map<string, BillingOrderRecord>;
  processedEventIds: Set<string>;
  subscriptions: Map<string, SubscriptionRecord>;
  scheduledMonitors: Map<string, ScheduledMonitorRecord>;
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
  };
}

function getMemoryStore(): MemoryStoreState {
  if (!globalStoreRef.__zeroCiteMemoryStore) {
    globalStoreRef.__zeroCiteMemoryStore = createEmptyMemoryStore();
  }
  return globalStoreRef.__zeroCiteMemoryStore;
}

/**
 * Resets the process-local fallback store cleanly for deterministic Vitest suites.
 */
export function resetStoreForTests(): void {
  globalStoreRef.__zeroCiteMemoryStore = createEmptyMemoryStore();
}

/**
 * Looks up a cached HTTP 200 Scrapingdog response in Supabase (or in-memory fallback).
 */
export async function getCachedEntry(
  cacheKey: string,
  maxAgeMs?: number,
): Promise<CacheEntryRow | null> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("cache_entries")
        .select(
          "cache_key, endpoint, params_json, response_body, content_type, status_code, credits_estimated, created_at",
        )
        .eq("cache_key", cacheKey)
        .maybeSingle();

      if (!error && data) {
        const createdMs = Date.parse(data.created_at);
        if (
          typeof maxAgeMs === "number" &&
          Number.isFinite(createdMs) &&
          Date.now() - createdMs > maxAgeMs
        ) {
          return null;
        }
        return {
          cache_key: data.cache_key,
          endpoint: data.endpoint,
          params_json: data.params_json,
          response_body: data.response_body,
          content_type: data.content_type,
          status_code: data.status_code,
          credits_estimated: data.credits_estimated,
          created_at: Number.isFinite(createdMs) ? createdMs : Date.now(),
        };
      }
    } catch {
      // Fall through cleanly to memory cache if Postgres is temporarily unreachable.
    }
  }

  const row = getMemoryStore().cacheEntries.get(cacheKey);
  if (!row) return null;
  if (typeof maxAgeMs === "number" && Date.now() - row.created_at > maxAgeMs) {
    return null;
  }
  return row;
}

/**
 * Persists a successful (HTTP 200) upstream Scrapingdog response in Supabase + memory cache.
 */
export async function setCachedEntry(entry: CacheEntryRow): Promise<void> {
  if (entry.status_code !== 200) {
    throw new Error(
      `Refusing to cache non-200 status code: ${entry.status_code}`,
    );
  }

  getMemoryStore().cacheEntries.set(entry.cache_key, entry);

  const supabase = getSupabaseAdminClient();
  if (!supabase) return;

  try {
    await supabase.from("cache_entries").upsert(
      {
        cache_key: entry.cache_key,
        endpoint: entry.endpoint,
        params_json: entry.params_json,
        response_body: entry.response_body,
        content_type: entry.content_type,
        status_code: entry.status_code,
        credits_estimated: entry.credits_estimated,
        created_at: new Date(entry.created_at).toISOString(),
      },
      { onConflict: "cache_key" },
    );
  } catch {
    // Keep live audit non-blocking if cache persistence fails transiently.
  }
}

/**
 * Records an API request or cache hit in Supabase credit_audit_log (and memory store).
 */
export async function logCreditCall(
  entry: Omit<TelemetryLogRow, "id">,
): Promise<void> {
  const store = getMemoryStore();
  store.telemetryLogs.push({
    ...entry,
    id: store.nextLogId++,
  });
  if (store.telemetryLogs.length > 500) {
    store.telemetryLogs.shift();
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) return;

  try {
    await supabase.from("credit_audit_log").insert({
      session_id: entry.session_id,
      endpoint: entry.endpoint,
      params_summary: entry.params_summary,
      cache_hit: entry.cache_hit === 1,
      estimated_credits: entry.estimated_credits,
      latency_ms: entry.latency_ms,
      status_code: entry.status_code,
      created_at: new Date(entry.created_at).toISOString(),
    });
  } catch {
    // Never abort a live search audit solely due to telemetry write failure.
  }
}

function summarizeTelemetryRows(
  logs: TelemetryLogRow[],
  limit: number,
  storageBackend: "supabase" | "memory",
): TelemetrySummary {
  let totalLiveCreditsSpent = 0;
  let totalCreditsSavedByCache = 0;
  let cacheHitCount = 0;
  let liveCallCount = 0;

  for (const row of logs) {
    if (row.cache_hit === 1) {
      cacheHitCount += 1;
      totalCreditsSavedByCache += row.estimated_credits;
    } else {
      liveCallCount += 1;
      if (row.status_code === 200) {
        totalLiveCreditsSpent += row.estimated_credits;
      }
    }
  }

  return {
    logs: logs.slice(0, limit),
    totalLiveCreditsSpent,
    totalCreditsSavedByCache,
    cacheHitCount,
    liveCallCount,
    storageBackend,
  };
}

/**
 * Reads recent telemetry entries plus aggregated credit-savings counters.
 */
export async function getRecentTelemetry(limit = 50): Promise<TelemetrySummary> {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("credit_audit_log")
        .select(
          "id, session_id, endpoint, params_summary, cache_hit, estimated_credits, latency_ms, status_code, created_at",
        )
        .order("id", { ascending: false })
        .limit(500);

      if (!error && data) {
        const mapped: TelemetryLogRow[] = data.map((row) => ({
          id: row.id,
          session_id: row.session_id,
          endpoint: row.endpoint,
          params_summary: row.params_summary,
          cache_hit: row.cache_hit ? 1 : 0,
          estimated_credits: row.estimated_credits,
          latency_ms: row.latency_ms,
          status_code: row.status_code,
          created_at: Date.parse(row.created_at) || Date.now(),
        }));
        return summarizeTelemetryRows(mapped, safeLimit, "supabase");
      }
    } catch {
      // Fall back to memory store cleanly.
    }
  }

  const memLogs = [...getMemoryStore().telemetryLogs].reverse();
  return summarizeTelemetryRows(memLogs, safeLimit, "memory");
}

/**
 * Persists a completed GEO audit run in Supabase audit_runs (+ memory store).
 */
export async function saveAuditRun(
  report: AuditReportPayload,
  options: { userId?: string | null; workspaceKey?: string | null } = {},
): Promise<AuditRunRecord> {
  const record: AuditRunRecord = {
    auditId: report.auditId,
    userId: options.userId ?? null,
    workspaceKey: options.workspaceKey ?? null,
    query: report.query,
    targetDomain: report.targetDomain ?? null,
    competitorDomain: report.competitorDomain ?? null,
    country: report.country,
    mode: report.mode,
    overlapPercent: report.overlapPercent,
    paradoxDomain: report.topParadoxDomain?.domain ?? null,
    targetScore: report.passageDiff.targetPage?.totalScore ?? null,
    winnerScore: report.passageDiff.winnerPage?.totalScore ?? null,
    totalEstimatedCredits: report.totalEstimatedCredits,
    totalCacheSavedCredits: report.totalCacheSavedCredits,
    report,
    createdAt: new Date(report.generatedAt).toISOString(),
  };

  getMemoryStore().auditRuns.set(record.auditId, record);

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      await supabase.from("audit_runs").upsert(
        {
          audit_id: record.auditId,
          user_id: record.userId,
          workspace_key: record.workspaceKey,
          query: record.query,
          target_domain: record.targetDomain,
          competitor_domain: record.competitorDomain,
          country: record.country,
          mode: record.mode,
          overlap_percent: record.overlapPercent,
          paradox_domain: record.paradoxDomain,
          target_score: record.targetScore,
          winner_score: record.winnerScore,
          total_estimated_credits: record.totalEstimatedCredits,
          total_cache_saved_credits: record.totalCacheSavedCredits,
          report: record.report as unknown as Json,
          created_at: record.createdAt,
        },
        { onConflict: "audit_id" },
      );
    } catch {
      // Non-blocking fallback.
    }
  }

  return record;
}

export async function getAuditRunById(
  auditId: string,
): Promise<AuditRunRecord | null> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("audit_runs")
        .select("*")
        .eq("audit_id", auditId)
        .maybeSingle();
      if (!error && data) {
        return {
          id: data.id,
          auditId: data.audit_id,
          userId: data.user_id,
          workspaceKey: data.workspace_key,
          query: data.query,
          targetDomain: data.target_domain,
          competitorDomain: data.competitor_domain,
          country: data.country,
          mode: data.mode === "live" ? "live" : "cached",
          overlapPercent: data.overlap_percent,
          paradoxDomain: data.paradox_domain,
          targetScore: data.target_score,
          winnerScore: data.winner_score,
          totalEstimatedCredits: data.total_estimated_credits,
          totalCacheSavedCredits: data.total_cache_saved_credits,
          report: data.report as unknown as AuditReportPayload,
          createdAt: data.created_at,
        };
      }
    } catch {
      // Fall back to memory store.
    }
  }

  return getMemoryStore().auditRuns.get(auditId) ?? null;
}

export async function listAuditRuns(options: {
  userId?: string;
  workspaceKey?: string;
  limit?: number;
} = {}): Promise<AuditRunRecord[]> {
  const safeLimit = Math.max(1, Math.min(100, options.limit ?? 20));
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    try {
      let query = supabase
        .from("audit_runs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(safeLimit);

      if (options.userId) {
        query = query.eq("user_id", options.userId);
      } else if (options.workspaceKey) {
        query = query.eq("workspace_key", options.workspaceKey);
      }

      const { data, error } = await query;
      if (!error && data) {
        return data.map((row) => ({
          id: row.id,
          auditId: row.audit_id,
          userId: row.user_id,
          workspaceKey: row.workspace_key,
          query: row.query,
          targetDomain: row.target_domain,
          competitorDomain: row.competitor_domain,
          country: row.country,
          mode: row.mode === "live" ? "live" : "cached",
          overlapPercent: row.overlap_percent,
          paradoxDomain: row.paradox_domain,
          targetScore: row.target_score,
          winnerScore: row.winner_score,
          totalEstimatedCredits: row.total_estimated_credits,
          totalCacheSavedCredits: row.total_cache_saved_credits,
          report: row.report as unknown as AuditReportPayload,
          createdAt: row.created_at,
        }));
      }
    } catch {
      // Fall back to memory store.
    }
  }

  return [...getMemoryStore().auditRuns.values()]
    .filter((item) => {
      if (options.userId) return item.userId === options.userId;
      if (options.workspaceKey) return item.workspaceKey === options.workspaceKey;
      return true;
    })
    .reverse()
    .slice(0, safeLimit);
}

/**
 * Records a newly issued Razorpay Payment Link in billing_orders.
 */
export async function createBillingOrder(
  input: Omit<BillingOrderRecord, "createdAt" | "updatedAt">,
): Promise<BillingOrderRecord> {
  const nowIso = new Date().toISOString();
  const record: BillingOrderRecord = {
    ...input,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  getMemoryStore().billingOrders.set(record.paymentLinkId, record);

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    await supabase.from("billing_orders").upsert(
      {
        user_id: record.userId,
        workspace_key: record.workspaceKey,
        payment_link_id: record.paymentLinkId,
        reference_id: record.referenceId,
        plan: record.plan,
        amount: record.amount,
        currency: record.currency,
        status: record.status,
        short_url: record.shortUrl,
        razorpay_payment_id: record.razorpayPaymentId,
        razorpay_event_id: record.razorpayEventId,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
      },
      { onConflict: "payment_link_id" },
    );
  }

  return record;
}

const PLAN_MONTHLY_QUOTA: Record<SubscriptionPlan, number> = {
  free: 0,
  pro: 2_000,
  agency: 10_000,
};

/**
 * Applies a verified Razorpay webhook event idempotently to billing_orders and subscriptions.
 */
export async function applyBillingWebhookUpdate(params: {
  eventId: string;
  paymentLinkId: string;
  referenceId?: string;
  paymentId?: string | null;
  status: BillingOrderStatus;
  customerEmail?: string | null;
  planHint?: Exclude<SubscriptionPlan, "free">;
  rawPayload?: Json;
}): Promise<{ idempotentDuplicate: boolean; order: BillingOrderRecord | null }> {
  const store = getMemoryStore();
  if (store.processedEventIds.has(params.eventId)) {
    return {
      idempotentDuplicate: true,
      order: store.billingOrders.get(params.paymentLinkId) ?? null,
    };
  }

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data: existingEvent } = await supabase
      .from("billing_orders")
      .select("payment_link_id, status, razorpay_event_id")
      .eq("razorpay_event_id", params.eventId)
      .maybeSingle();

    if (existingEvent) {
      return {
        idempotentDuplicate: true,
        order: store.billingOrders.get(existingEvent.payment_link_id) ?? null,
      };
    }
  }

  store.processedEventIds.add(params.eventId);
  const nowIso = new Date().toISOString();

  let order = store.billingOrders.get(params.paymentLinkId) ?? null;

  if (!order && supabase) {
    const { data: dbOrder } = await supabase
      .from("billing_orders")
      .select("*")
      .eq("payment_link_id", params.paymentLinkId)
      .maybeSingle();

    if (dbOrder) {
      order = {
        id: dbOrder.id,
        userId: dbOrder.user_id,
        workspaceKey: dbOrder.workspace_key,
        paymentLinkId: dbOrder.payment_link_id,
        referenceId: dbOrder.reference_id,
        plan: dbOrder.plan === "agency" ? "agency" : "pro",
        amount: dbOrder.amount,
        currency: dbOrder.currency,
        status: dbOrder.status as BillingOrderStatus,
        shortUrl: dbOrder.short_url,
        razorpayPaymentId: dbOrder.razorpay_payment_id,
        razorpayEventId: dbOrder.razorpay_event_id,
        createdAt: dbOrder.created_at,
        updatedAt: dbOrder.updated_at,
      };
    }
  }

  const effectivePlan: Exclude<SubscriptionPlan, "free"> =
    order?.plan ?? params.planHint ?? "pro";

  if (order) {
    order = {
      ...order,
      status: params.status,
      razorpayPaymentId: params.paymentId ?? order.razorpayPaymentId,
      razorpayEventId: params.eventId,
      updatedAt: nowIso,
    };
    store.billingOrders.set(order.paymentLinkId, order);
  }

  if (supabase && order) {
    await supabase
      .from("billing_orders")
      .update({
        status: params.status,
        razorpay_payment_id: params.paymentId ?? null,
        razorpay_event_id: params.eventId,
        raw_payload: params.rawPayload ?? null,
        updated_at: nowIso,
      })
      .eq("payment_link_id", params.paymentLinkId);
  }

  if (params.status === "paid") {
    const subscriberKey = order?.userId
      ? `user:${order.userId}`
      : order?.workspaceKey
        ? `workspace:${order.workspaceKey}`
        : params.referenceId
          ? `ref:${params.referenceId}`
          : `link:${params.paymentLinkId}`;

    const validUntil = new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000,
    ).toISOString();

    const subscription: SubscriptionRecord = {
      subscriberKey,
      userId: order?.userId ?? null,
      customerEmail: params.customerEmail ?? null,
      plan: effectivePlan,
      monthlyCreditQuota: PLAN_MONTHLY_QUOTA[effectivePlan],
      creditsUsedThisPeriod: 0,
      paymentLinkId: params.paymentLinkId,
      status: "active",
      validUntil,
      updatedAt: nowIso,
    };

    store.subscriptions.set(subscriberKey, subscription);

    if (supabase) {
      await supabase.from("subscriptions").upsert(
        {
          subscriber_key: subscriberKey,
          user_id: subscription.userId,
          customer_email: subscription.customerEmail,
          plan: subscription.plan,
          monthly_credit_quota: subscription.monthlyCreditQuota,
          credits_used_this_period: 0,
          payment_link_id: subscription.paymentLinkId,
          status: subscription.status,
          valid_until: subscription.validUntil,
          updated_at: nowIso,
        },
        { onConflict: "subscriber_key" },
      );
    }
  }

  return { idempotentDuplicate: false, order };
}

export async function getSubscriptionByKey(
  subscriberKey: string,
): Promise<SubscriptionRecord> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("subscriber_key", subscriberKey)
        .maybeSingle();

      if (!error && data) {
        return {
          subscriberKey: data.subscriber_key,
          userId: data.user_id,
          customerEmail: data.customer_email,
          plan:
            data.plan === "agency" || data.plan === "pro" ? data.plan : "free",
          monthlyCreditQuota: data.monthly_credit_quota,
          creditsUsedThisPeriod: data.credits_used_this_period,
          paymentLinkId: data.payment_link_id,
          status: (data.status as SubscriptionRecord["status"]) ?? "active",
          validUntil: data.valid_until,
          updatedAt: data.updated_at,
        };
      }
    } catch {
      // Fall back to memory store cleanly.
    }
  }

  return (
    getMemoryStore().subscriptions.get(subscriberKey) ?? {
      subscriberKey,
      userId: null,
      customerEmail: null,
      plan: "free",
      monthlyCreditQuota: 0,
      creditsUsedThisPeriod: 0,
      paymentLinkId: null,
      status: "active",
      validUntil: null,
      updatedAt: new Date(0).toISOString(),
    }
  );
}

export async function createScheduledMonitor(input: {
  userId?: string | null;
  subscriberKey: string;
  query: string;
  targetDomain?: string | null;
  competitorDomain?: string | null;
  country?: string;
  cadence?: "daily" | "weekly";
}): Promise<ScheduledMonitorRecord> {
  const nowIso = new Date().toISOString();
  const id = crypto.randomUUID();
  const record: ScheduledMonitorRecord = {
    id,
    userId: input.userId ?? null,
    subscriberKey: input.subscriberKey,
    query: input.query,
    targetDomain: input.targetDomain ?? null,
    competitorDomain: input.competitorDomain ?? null,
    country: input.country ?? "in",
    cadence: input.cadence ?? "weekly",
    enabled: true,
    lastRunAt: null,
    lastSignalScore: null,
    createdAt: nowIso,
  };

  getMemoryStore().scheduledMonitors.set(id, record);

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    await supabase.from("scheduled_monitors").insert({
      id: record.id,
      user_id: record.userId,
      subscriber_key: record.subscriberKey,
      query: record.query,
      target_domain: record.targetDomain,
      competitor_domain: record.competitorDomain,
      country: record.country,
      cadence: record.cadence,
      enabled: record.enabled,
      created_at: record.createdAt,
      updated_at: record.createdAt,
    });
  }

  return record;
}

export async function listScheduledMonitors(
  subscriberKey?: string,
): Promise<ScheduledMonitorRecord[]> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      let query = supabase
        .from("scheduled_monitors")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (subscriberKey) {
        query = query.eq("subscriber_key", subscriberKey);
      }

      const { data, error } = await query;
      if (!error && data) {
        return data.map((row) => ({
          id: row.id,
          userId: row.user_id,
          subscriberKey: row.subscriber_key,
          query: row.query,
          targetDomain: row.target_domain,
          competitorDomain: row.competitor_domain,
          country: row.country,
          cadence: row.cadence === "daily" ? "daily" : "weekly",
          enabled: row.enabled,
          lastRunAt: row.last_run_at,
          lastSignalScore: row.last_signal_score,
          createdAt: row.created_at,
        }));
      }
    } catch {
      // Fall back to memory store.
    }
  }

  return [...getMemoryStore().scheduledMonitors.values()]
    .filter((m) => (!subscriberKey ? true : m.subscriberKey === subscriberKey))
    .reverse();
}
