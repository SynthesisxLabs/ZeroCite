import { NextResponse } from "next/server";
import { fetchAccountTelemetry } from "@/lib/scrapingdog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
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
