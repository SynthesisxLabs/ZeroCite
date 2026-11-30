import crypto from "node:crypto";
import type { AuditReportPayload } from "@/lib/geo/types";
import { getSupabaseAdminClient, type Json } from "@/lib/supabase";
import {
  getMemoryStore,
  type AuditRunRecord,
  type ScheduledMonitorRecord,
} from "./memory-store";

export async function saveAuditRun(
  report: AuditReportPayload,
  options: {
    userId?: string | null;
    workspaceId?: string | null;
    workspaceKey?: string | null;
  } = {},
): Promise<AuditRunRecord> {
  const record: AuditRunRecord = {
    auditId: report.auditId,
    userId: options.userId ?? null,
    workspaceId: options.workspaceId ?? null,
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
    const { error } = await supabase.from("audit_runs").upsert(
      {
        audit_id: record.auditId,
        user_id: record.userId,
        workspace_id: record.workspaceId ?? null,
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

    if (error) {
      throw new Error(`Failed to persist audit run: ${error.message}`);
    }
  }

  return record;
}

export async function getAuditRunById(
  auditId: string,
): Promise<AuditRunRecord | null> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("audit_runs")
      .select("*")
      .eq("audit_id", auditId)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to load audit run: ${error.message}`);
    }

    if (data) {
      return {
        id: data.id,
        auditId: data.audit_id,
        userId: data.user_id,
        workspaceId: data.workspace_id,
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
  }

  return getMemoryStore().auditRuns.get(auditId) ?? null;
}

export async function listAuditRuns(options: {
  userId?: string;
  workspaceId?: string;
  workspaceKey?: string;
  limit?: number;
} = {}): Promise<AuditRunRecord[]> {
  const safeLimit = Math.max(1, Math.min(100, options.limit ?? 20));
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    let query = supabase
      .from("audit_runs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (options.workspaceId) {
      query = query.eq("workspace_id", options.workspaceId);
    } else if (options.userId) {
      query = query.eq("user_id", options.userId);
    } else if (options.workspaceKey) {
      query = query.eq("workspace_key", options.workspaceKey);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Failed to list audit runs: ${error.message}`);
    }

    if (data) {
      return data.map((row) => ({
        id: row.id,
        auditId: row.audit_id,
        userId: row.user_id,
        workspaceId: row.workspace_id,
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
  }

  return [...getMemoryStore().auditRuns.values()]
    .filter((item) => {
      if (options.workspaceId) return item.workspaceId === options.workspaceId;
      if (options.userId) return item.userId === options.userId;
      if (options.workspaceKey) return item.workspaceKey === options.workspaceKey;
      return true;
    })
    .reverse()
    .slice(0, safeLimit);
}

export async function createScheduledMonitor(input: {
  userId?: string | null;
  workspaceId?: string | null;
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
    workspaceId: input.workspaceId ?? null,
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
    const { error } = await supabase.from("scheduled_monitors").insert({
      id: record.id,
      user_id: record.userId,
      workspace_id: record.workspaceId ?? null,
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

    if (error) {
      throw new Error(`Failed to create monitor: ${error.message}`);
    }
  }

  return record;
}

export async function listScheduledMonitors(
  filter: { subscriberKey?: string; workspaceId?: string; onlyEnabled?: boolean } | string = {},
): Promise<ScheduledMonitorRecord[]> {
  const normalizedFilter =
    typeof filter === "string" ? { subscriberKey: filter } : filter;
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    let query = supabase
      .from("scheduled_monitors")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (normalizedFilter.workspaceId) {
      query = query.eq("workspace_id", normalizedFilter.workspaceId);
    } else if (normalizedFilter.subscriberKey) {
      query = query.eq("subscriber_key", normalizedFilter.subscriberKey);
    }

    if (normalizedFilter.onlyEnabled) {
      query = query.eq("enabled", true);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Failed to list scheduled monitors: ${error.message}`);
    }

    if (data) {
      return data.map((row) => ({
        id: row.id,
        userId: row.user_id,
        workspaceId: row.workspace_id,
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
  }

  return [...getMemoryStore().scheduledMonitors.values()]
    .filter((m) => {
      if (normalizedFilter.onlyEnabled && !m.enabled) return false;
      if (normalizedFilter.workspaceId) {
        return m.workspaceId === normalizedFilter.workspaceId;
      }
      if (normalizedFilter.subscriberKey) {
        return m.subscriberKey === normalizedFilter.subscriberKey;
      }
      return true;
    })
    .reverse();
}

export async function markMonitorExecuted(
  monitorId: string,
  signalScore: number | null,
): Promise<void> {
  const nowIso = new Date().toISOString();
  const existing = getMemoryStore().scheduledMonitors.get(monitorId);
  if (existing) {
    getMemoryStore().scheduledMonitors.set(monitorId, {
      ...existing,
      lastRunAt: nowIso,
      lastSignalScore: signalScore,
    });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) return;

  const { error } = await supabase
    .from("scheduled_monitors")
    .update({
      last_run_at: nowIso,
      last_signal_score: signalScore,
      updated_at: nowIso,
    })
    .eq("id", monitorId);

  if (error) {
    throw new Error(`Failed to update monitor run timestamp: ${error.message}`);
  }
}
