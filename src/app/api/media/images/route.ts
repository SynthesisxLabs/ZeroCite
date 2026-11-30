import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchStudioGoogleImages } from "@/lib/scrapingdog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QuerySchema = z.object({
  query: z.string().trim().min(2).max(240),
  country: z.enum(["in", "us", "uk", "gb"]).optional().default("in"),
  forceRefresh: z.boolean().optional().default(false),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    query: searchParams.get("query") ?? "",
    country: searchParams.get("country") ?? "in",
    forceRefresh: searchParams.get("forceRefresh") === "true",
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid image search parameters.",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  const res = await fetchStudioGoogleImages({
    query: parsed.data.query,
    country: parsed.data.country,
    bypassCache: parsed.data.forceRefresh,
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: res.error ?? "Failed to fetch Google Images." },
      { status: res.status || 502 },
    );
  }

  return NextResponse.json(
    {
      query: parsed.data.query,
      country: parsed.data.country,
      cacheHit: res.cacheHit,
      estimatedCredits: res.estimatedCredits,
      latencyMs: res.latencyMs,
      images: res.data ?? [],
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
