import { NextResponse } from "next/server";
import { getRecentTelemetry } from "@/lib/db";
import {
  authenticateRequest,
  enforceRateLimit,
  extractClientIp,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ip = extractClientIp(request);
  const rate = await enforceRateLimit(`telemetry:${ip}`, 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please retry shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  const auth = await authenticateRequest(request, { requireAuth: false });
  if (!auth.ok) return auth.response;

  if (!auth.actor?.workspaceId) {
    return NextResponse.json(
      {
        logs: [],
        totalLiveCreditsSpent: 0,
        totalCreditsSavedByCache: 0,
        cacheHitCount: 0,
        liveCallCount: 0,
        storageBackend: "memory",
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const limitParam = Number(searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(limitParam) ? limitParam : 50;

  const summary = await getRecentTelemetry(limit, auth.actor.workspaceId);

  return NextResponse.json(summary, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
