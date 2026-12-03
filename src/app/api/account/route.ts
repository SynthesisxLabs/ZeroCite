import { NextResponse } from "next/server";
import { fetchAccountTelemetry } from "@/lib/scrapingdog";
import {
  authenticateRequest,
  enforceRateLimit,
  extractClientIp,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ip = extractClientIp(request);
  const rate = await enforceRateLimit(`account:${ip}`, 60, 60_000);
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

  if (!auth.actor) {
    return NextResponse.json(
      {
        configured: false,
        requestLimit: null,
        requestUsed: null,
        remainingCredits: null,
        threadCount: null,
        concurrency_limit: null,
        pack: "demo",
        validity: null,
        cachedAt: Date.now(),
        cacheHit: true,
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
  const forceRefresh = searchParams.get("refresh") === "1";

  const telemetry = await fetchAccountTelemetry(forceRefresh);

  return NextResponse.json(telemetry, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
