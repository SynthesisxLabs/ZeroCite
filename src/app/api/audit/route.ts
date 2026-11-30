import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuditRunById, listAuditRuns, saveAuditRun } from "@/lib/db";
import { executeAuditPipeline } from "@/lib/geo";
import {
  authenticateRequest,
  enforceRateLimit,
  extractClientIp,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AuditRequestSchema = z.object({
  query: z.string().trim().min(2).max(240),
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
    const record = await getAuditRunById(auditId);
    if (!record) {
      return NextResponse.json(
        { error: "Audit run not found." },
        { status: 404 },
      );
    }

    const ownsUser = Boolean(record.userId) && record.userId === actor.userId;
    const ownsWorkspace =
      Boolean(record.workspaceId) && record.workspaceId === actor.workspaceId;
    if (!ownsUser && !ownsWorkspace) {
      return NextResponse.json(
        { error: "Forbidden: audit run belongs to another workspace." },
        { status: 403 },
      );
    }

    return NextResponse.json(record, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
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
  const rate = enforceRateLimit(`audit:${ip}`, 30, 60_000);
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

  const requireAuthForLive =
    process.env.ZEROCITE_ENFORCE_AUTH_FOR_LIVE === "true" &&
    parsedInput.data.mode === "live";

  const auth = await authenticateRequest(request, {
    requireAuth: requireAuthForLive,
    consumeCredits: parsedInput.data.mode === "live" ? 37 : 0,
    requirePaidQuota: requireAuthForLive,
  });
  if (!auth.ok) return auth.response;

  const outcome = await executeAuditPipeline(parsedInput.data);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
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
