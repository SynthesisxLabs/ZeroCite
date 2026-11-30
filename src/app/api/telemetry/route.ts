import { NextResponse } from "next/server";
import { getRecentTelemetry } from "@/lib/db";
import { authenticateRequest } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateRequest(request, { requireAuth: false });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const limitParam = Number(searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(limitParam) ? limitParam : 50;

  const summary = await getRecentTelemetry(
    limit,
    auth.actor?.workspaceId ?? undefined,
  );

  return NextResponse.json(summary, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
