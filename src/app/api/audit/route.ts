import { NextResponse } from "next/server";
import { z } from "zod";
import {
  consumeCachedAuditQuota,
  consumeSubscriberCredits,
  listAuditRuns,
  saveAuditRun,
} from "@/lib/db";
import { executeAuditPipeline } from "@/lib/geo";
import {
  authenticateRequest,
  checkPaidQuotaAvailability,
  enforceRateLimit,
  extractClientIp,
  resolveAuditReportForActor,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const AuditRequestSchema = z.object({
  query: z.string().trim().min(2).max(240),
  auditScope: z.enum(["compare", "single", "query"]).optional(),
  targetDomain: z.string().trim().max(120).optional(),
  competitorDomain: z.string().trim().max(120).optional(),
  country: z.enum(["in", "us", "uk", "gb"]).optional().default("in"),
  mode: z.enum(["cached", "live"]).optional().default("cached"),
  forceRefresh: z.boolean().optional().default(false),
  persist: z.boolean().optional().default(false),
  workspaceKey: z.string().trim().max(120).optional(),
});

export async function GET(request: Request) {
  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;

  const actor = auth.actor!;
  const { searchParams } = new URL(request.url);
  const auditId = searchParams.get("auditId")?.trim();
  const limitParam = Number(searchParams.get("limit") ?? "20");

  if (auditId) {
    const resolved = await resolveAuditReportForActor({ auditId, actor });
    if (!resolved.ok) {
      return NextResponse.json(
        { error: resolved.error },
        { status: resolved.status },
      );
    }
    return NextResponse.json(
      { auditId, report: resolved.report },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const runs = await listAuditRuns({
    workspaceId: actor.workspaceId ?? undefined,
    userId: actor.workspaceId ? undefined : (actor.userId ?? undefined),
    limit: Number.isFinite(limitParam) ? limitParam : 20,
  });

  return NextResponse.json(
    { runs },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const ip = extractClientIp(request);
  const rate = await enforceRateLimit(`audit:${ip}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please retry shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsedInput = AuditRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        error: "Invalid audit parameters.",
        issues: parsedInput.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  const enforceLiveQuota =
    process.env.ZEROCITE_ENFORCE_AUTH_FOR_LIVE === "true" &&
    parsedInput.data.mode === "live";
  const enforceCachedQuota =
    process.env.ZEROCITE_ENFORCE_AUTH_FOR_LIVE === "true" &&
    parsedInput.data.mode === "cached";

  const auth = await authenticateRequest(request, {
    requireAuth: enforceLiveQuota,
  });
  if (!auth.ok) return auth.response;

  if (enforceLiveQuota && auth.actor) {
    const quotaError = await checkPaidQuotaAvailability(auth.actor, 1);
    if (quotaError) return quotaError;
  }

  if (enforceCachedQuota && auth.actor) {
    const cachedQuota = await consumeCachedAuditQuota(auth.actor.subscriberKey, 5);
    if (!cachedQuota.allowed) {
      return NextResponse.json(
        {
          error:
            "Free tier limit reached (5 cached audits/month). Upgrade to Pro or Agency for unlimited cached & live audits.",
          plan: cachedQuota.plan,
          cachedUsed: cachedQuota.cachedUsed,
        },
        { status: 402 },
      );
    }
  }

  const outcome = await executeAuditPipeline(parsedInput.data);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  if (
    enforceLiveQuota &&
    auth.actor &&
    outcome.report.totalEstimatedCredits > 0
  ) {
    await consumeSubscriberCredits(
      auth.actor.subscriberKey,
      outcome.report.totalEstimatedCredits,
    );
  }

  if (
    parsedInput.data.mode === "live" ||
    parsedInput.data.persist ||
    Boolean(auth.actor)
  ) {
    await saveAuditRun(outcome.report, {
      userId: auth.actor?.userId ?? null,
      workspaceId: auth.actor?.workspaceId ?? null,
      workspaceKey:
        auth.actor?.workspaceId ?? parsedInput.data.workspaceKey ?? null,
    });
  }

  return NextResponse.json(outcome.report, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
