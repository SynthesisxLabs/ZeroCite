import { NextResponse } from "next/server";
import { z } from "zod";
import { buildAgentHandoffBundle } from "@/lib/prompts";
import {
  authenticateRequest,
  enforceRouteRateLimit,
  resolveAuditReportForActor,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PromptsRequestSchema = z.object({
  auditId: z.string().trim().min(1).optional(),
  report: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(request: Request) {
  const rateError = await enforceRouteRateLimit(request, "prompts", 60, 60_000);
  if (rateError) return rateError;

  const { searchParams } = new URL(request.url);
  const auditId = searchParams.get("auditId")?.trim();

  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;

  const resolved = await resolveAuditReportForActor({
    auditId,
    actor: auth.actor,
  });

  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error },
      { status: resolved.status },
    );
  }

  return NextResponse.json(buildAgentHandoffBundle(resolved.report), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const rateError = await enforceRouteRateLimit(request, "prompts", 60, 60_000);
  if (rateError) return rateError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = PromptsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid agent prompt request.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const auth = await authenticateRequest(request, {
    requireAuth: Boolean(parsed.data.auditId && !parsed.data.report),
  });
  if (!auth.ok) return auth.response;

  const resolved = await resolveAuditReportForActor({
    inlineReport: parsed.data.report,
    auditId: parsed.data.auditId,
    actor: auth.actor,
  });

  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error },
      { status: resolved.status },
    );
  }

  return NextResponse.json(buildAgentHandoffBundle(resolved.report), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
