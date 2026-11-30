import { NextResponse } from "next/server";
import { getRecentTelemetry } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limitParam = Number(searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(limitParam) ? limitParam : 50;

  const summary = await getRecentTelemetry(limit);

  return NextResponse.json(summary, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
