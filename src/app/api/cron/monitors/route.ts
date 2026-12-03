import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  cleanupExpiredCache,
  consumeSubscriberCredits,
  getSubscriptionByKey,
  listAuditRuns,
  listScheduledMonitors,
  markMonitorExecuted,
  saveAuditRun,
} from "@/lib/db";
import { extractBearerToken, isConfiguredValue } from "@/lib/env";
import { computeAuditHistoryDiff, executeAuditPipeline } from "@/lib/geo";
import { normalizeDomain } from "@/lib/parsers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!isConfiguredValue(secret)) {
    return false;
  }

  const token = extractBearerToken(request) ?? "";
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(secret.trim(), "utf8");
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

function isMonitorDue(
  lastRunAt: string | null,
  cadence: "daily" | "weekly",
): boolean {
  if (!lastRunAt) return true;
  const elapsedMs = Date.now() - Date.parse(lastRunAt);
  if (!Number.isFinite(elapsedMs)) return true;
  const thresholdMs =
    cadence === "daily" ? 20 * 60 * 60 * 1000 : 6 * 24 * 60 * 60 * 1000;
  return elapsedMs >= thresholdMs;
}

async function runMonitorsWorker(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json(
      { error: "Unauthorized cron invocation." },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") === "live" ? "live" : "cached";
  const monitors = await listScheduledMonitors({ onlyEnabled: true });

  const dueMonitors = monitors.filter((m) =>
    isMonitorDue(m.lastRunAt, m.cadence),
  );

  const results: Array<{
    monitorId: string;
    query: string;
    ok: boolean;
    signalScore: number | null;
    regressionDetected?: boolean;
    diffSummary?: string;
    error?: string;
  }> = [];

  for (const monitor of dueMonitors.slice(0, 10)) {
    const country =
      monitor.country === "us" || monitor.country === "uk"
        ? monitor.country
        : "in";

    if (mode === "live") {
      const sub = await getSubscriptionByKey(monitor.subscriberKey);
      const remaining = Math.max(
        0,
        (sub?.monthlyCreditQuota ?? 0) - (sub?.creditsUsedThisPeriod ?? 0),
      );
      if (!sub || sub.status !== "active" || remaining < 32) {
        results.push({
          monitorId: monitor.id,
          query: monitor.query,
          ok: false,
          signalScore: null,
          error: "Insufficient paid workspace credits for live cron monitor.",
        });
        continue;
      }
    }

    const outcome = await executeAuditPipeline({
      query: monitor.query,
      targetDomain: monitor.targetDomain ?? undefined,
      competitorDomain: monitor.competitorDomain ?? undefined,
      country,
      mode,
    });

    if (!outcome.ok) {
      results.push({
        monitorId: monitor.id,
        query: monitor.query,
        ok: false,
        signalScore: null,
        error: outcome.error,
      });
      continue;
    }

    if (mode === "live" && outcome.report.totalEstimatedCredits > 0) {
      await consumeSubscriberCredits(
        monitor.subscriberKey,
        outcome.report.totalEstimatedCredits,
      );
    }

    const previousRuns = await listAuditRuns({
      workspaceId: monitor.workspaceId ?? undefined,
      userId: monitor.workspaceId ? undefined : (monitor.userId ?? undefined),
      limit: 25,
    });
    const normalizedMonitorDomain = monitor.targetDomain
      ? normalizeDomain(monitor.targetDomain)
      : null;
    const previousRun = previousRuns.find((run) => {
      if (run.query.trim().toLowerCase() !== monitor.query.trim().toLowerCase()) {
        return false;
      }
      if (!normalizedMonitorDomain) return true;
      return (
        (run.targetDomain ? normalizeDomain(run.targetDomain) : "") ===
        normalizedMonitorDomain
      );
    });

    const diff = previousRun
      ? computeAuditHistoryDiff(previousRun.report, outcome.report)
      : null;

    const score = outcome.report.passageDiff.targetPage?.totalScore ?? null;
    await saveAuditRun(outcome.report, {
      userId: monitor.userId,
      workspaceId: monitor.workspaceId ?? null,
    });
    await markMonitorExecuted(monitor.id, score);

    results.push({
      monitorId: monitor.id,
      query: monitor.query,
      ok: true,
      signalScore: score,
      regressionDetected: diff?.regressionDetected ?? false,
      diffSummary: diff?.summary,
    });
  }

  const purgedCacheEntries = await cleanupExpiredCache();

  return NextResponse.json(
    {
      ranAt: new Date().toISOString(),
      checkedCount: dueMonitors.length,
      executedCount: results.length,
      purgedCacheEntries,
      results,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request) {
  return runMonitorsWorker(request);
}

export async function POST(request: Request) {
  return runMonitorsWorker(request);
}
