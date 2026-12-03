import { getSupabaseAdminClient } from "@/lib/supabase";
import {
  getMemoryStore,
  type CacheEntryRow,
  type TelemetryLogRow,
  type TelemetrySummary,
} from "./memory-store";

const ENDPOINT_TTL_MS: Record<string, number> = {
  "/google": 24 * 60 * 60 * 1000,
  "/google/ai_overview": 90 * 1000,
  "/google/ai_mode": 24 * 60 * 60 * 1000,
  "/google_images": 24 * 60 * 60 * 1000,
  "/google_videos": 24 * 60 * 60 * 1000,
  "/chatgpt": 24 * 60 * 60 * 1000,
  "/scrape": 7 * 24 * 60 * 60 * 1000,
};

function resolveCacheExpiry(entry: CacheEntryRow): number | null {
  if (typeof entry.expires_at === "number") return entry.expires_at;
  const ttl = ENDPOINT_TTL_MS[entry.endpoint] ?? 24 * 60 * 60 * 1000;
  return entry.created_at + ttl;
}

/**
 * Looks up an unexpired HTTP 200 response by SHA-256 key in Supabase (with memory fallback).
 */
export async function getCachedEntry(
  cacheKey: string,
  maxAgeMs?: number,
): Promise<CacheEntryRow | null> {
  const now = Date.now();
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("cache_entries")
        .select(
          "cache_key, endpoint, params_json, response_body, content_type, status_code, credits_estimated, created_at, expires_at",
        )
        .eq("cache_key", cacheKey)
        .maybeSingle();

      if (!error && data) {
        const expiresMs = data.expires_at ? Date.parse(data.expires_at) : null;
        if (expiresMs !== null && Number.isFinite(expiresMs) && expiresMs <= now) {
          return null;
        }
        const createdMs = Date.parse(data.created_at);
        if (
          typeof maxAgeMs === "number" &&
          Number.isFinite(createdMs) &&
          now - createdMs > maxAgeMs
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
          created_at: Number.isFinite(createdMs) ? createdMs : now,
          expires_at: expiresMs,
        };
      }
    } catch {
      // Fall back safely to memory cache if Postgres is transiently unreachable.
    }
  }

  const row = getMemoryStore().cacheEntries.get(cacheKey);
  if (!row) return null;
  if (typeof row.expires_at === "number" && row.expires_at <= now) {
    getMemoryStore().cacheEntries.delete(cacheKey);
    return null;
  }
  if (typeof maxAgeMs === "number" && now - row.created_at > maxAgeMs) {
    return null;
  }
  return row;
}

/**
 * Persists an HTTP 200 Scrapingdog payload with explicit TTL expiration.
 */
export async function setCachedEntry(entry: CacheEntryRow): Promise<void> {
  if (entry.status_code !== 200) {
    throw new Error(
      `Refusing to cache non-200 status code: ${entry.status_code}`,
    );
  }

  const expiresMs = resolveCacheExpiry(entry);
  const normalized: CacheEntryRow = { ...entry, expires_at: expiresMs };
  getMemoryStore().cacheEntries.set(normalized.cache_key, normalized);

  const supabase = getSupabaseAdminClient();
  if (!supabase) return;

  try {
    await supabase.from("cache_entries").upsert(
      {
        cache_key: normalized.cache_key,
        endpoint: normalized.endpoint,
        params_json: normalized.params_json,
        response_body: normalized.response_body,
        content_type: normalized.content_type,
        status_code: normalized.status_code,
        credits_estimated: normalized.credits_estimated,
        created_at: new Date(normalized.created_at).toISOString(),
        expires_at: expiresMs ? new Date(expiresMs).toISOString() : null,
      },
      { onConflict: "cache_key" },
    );
  } catch {
    // Non-blocking fallback for transient Postgres errors during live audit.
  }
}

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
      workspace_id: entry.workspace_id ?? null,
      endpoint: entry.endpoint,
      params_summary: entry.params_summary,
      cache_hit: entry.cache_hit === 1,
      estimated_credits: entry.estimated_credits,
      latency_ms: entry.latency_ms,
      status_code: entry.status_code,
      created_at: new Date(entry.created_at).toISOString(),
    });
  } catch {
    // Non-blocking telemetry log.
  }
}

function summarizeMemoryTelemetry(
  logs: TelemetryLogRow[],
  limit: number,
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
    storageBackend: "memory",
  };
}

/**
 * Fetches recent credit audit rows plus Postgres-aggregated totals (optionally scoped by workspaceId).
 */
export async function getRecentTelemetry(
  limit = 50,
  workspaceId?: string | null,
): Promise<TelemetrySummary> {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    try {
      let logQuery = supabase
        .from("credit_audit_log")
        .select(
          "id, session_id, endpoint, params_summary, cache_hit, estimated_credits, latency_ms, status_code, created_at",
        )
        .order("id", { ascending: false })
        .limit(safeLimit);

      if (workspaceId) {
        logQuery = logQuery.eq("workspace_id", workspaceId);
      }

      const [logsRes, summaryRes] = await Promise.all([
        logQuery,
        supabase.rpc("get_telemetry_summary_scoped", {
          p_workspace_id: workspaceId ?? undefined,
        }),
      ]);

      if (!logsRes.error && logsRes.data) {
        const mapped: TelemetryLogRow[] = logsRes.data.map((row) => ({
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

        const agg = Array.isArray(summaryRes.data)
          ? summaryRes.data[0]
          : undefined;
        if (!summaryRes.error && agg) {
          return {
            logs: mapped,
            totalLiveCreditsSpent: Number(agg.total_live_credits_spent ?? 0),
            totalCreditsSavedByCache: Number(
              agg.total_credits_saved_by_cache ?? 0,
            ),
            cacheHitCount: Number(agg.cache_hit_count ?? 0),
            liveCallCount: Number(agg.live_call_count ?? 0),
            storageBackend: "supabase",
          };
        }

        const fallbackTotals = summarizeMemoryTelemetry(mapped, safeLimit);
        return { ...fallbackTotals, storageBackend: "supabase" };
      }
    } catch {
      // Fall back to memory telemetry cleanly.
    }
  }

  return summarizeMemoryTelemetry(
    [...getMemoryStore().telemetryLogs].reverse(),
    safeLimit,
  );
}

/**
 * Purges expired cache_entries rows cleanly (for scheduled cleanup jobs).
 */
export async function cleanupExpiredCache(): Promise<number> {
  const now = Date.now();
  const store = getMemoryStore();
  let deleted = 0;
  for (const [k, row] of store.cacheEntries.entries()) {
    if (typeof row.expires_at === "number" && row.expires_at < now) {
      store.cacheEntries.delete(k);
      deleted += 1;
    }
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) return deleted;

  const { data, error } = await supabase.rpc("cleanup_expired_cache");
  if (error) {
    throw new Error(`Supabase cleanup_expired_cache failed: ${error.message}`);
  }
  return Number(data ?? deleted);
}
