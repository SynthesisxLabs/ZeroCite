import { NextResponse } from "next/server";
import { runQuantitativeBenchmark } from "@/lib/geo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const report = runQuantitativeBenchmark();
  return NextResponse.json(report, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
