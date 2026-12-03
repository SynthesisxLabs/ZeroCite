import { NextResponse } from "next/server";
import { z } from "zod";
import { createScheduledMonitor, listScheduledMonitors } from "@/lib/db";
import { authenticateRequest, enforceRouteRateLimit } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateMonitorSchema = z.object({
  query: z.string().trim().min(2).max(240),
  targetDomain: z.string().trim().max(120).optional().nullable(),
  competitorDomain: z.string().trim().max(120).optional().nullable(),
  country: z.enum(["in", "us", "uk"]).optional().default("in"),
  cadence: z.enum(["daily", "weekly"]).optional().default("weekly"),
});

export async function GET(request: Request) {
  const rateError = await enforceRouteRateLimit(request, "monitors", 60, 60_000);
  if (rateError) return rateError;

  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;

  const actor = auth.actor!;
  const monitors = await listScheduledMonitors(
    actor.workspaceId
      ? { workspaceId: actor.workspaceId }
      : { subscriberKey: actor.subscriberKey },
  );

  return NextResponse.json(
    { monitors },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const rateError = await enforceRouteRateLimit(request, "monitors", 30, 60_000);
  if (rateError) return rateError;

  const auth = await authenticateRequest(request, {
    requireAuth: true,
    strictUserCheck: true,
  });
  if (!auth.ok) return auth.response;

  const actor = auth.actor!;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = CreateMonitorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid monitor parameters.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const monitor = await createScheduledMonitor({
    ...parsed.data,
    userId: actor.userId,
    workspaceId: actor.workspaceId,
    subscriberKey: actor.subscriberKey,
  });

  return NextResponse.json(
    { monitor },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
