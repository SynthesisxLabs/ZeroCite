import { NextResponse } from "next/server";
import { z } from "zod";
import {
  collectFourSurfacesLive,
  scrapeMarkdownPageWithFallback,
} from "@/lib/collector";
import { findMatchingDemoSnapshot, hydrateSnapshotIntoCollected } from "@/lib/snapshots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AuditRequestSchema = z.object({
  query: z.string().trim().min(2).max(240),
  targetDomain: z.string().trim().max(120).optional(),
  competitorDomain: z.string().trim().max(120).optional(),
  country: z.enum(["in", "us", "uk", "gb"]).optional().default("in"),
  mode: z.enum(["cached", "live"]).optional().default("cached"),
  forceRefresh: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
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

  const input = parsedInput.data;

  if (input.mode === "cached") {
    const snapshot = findMatchingDemoSnapshot(input.query, input.country);
    if (!snapshot) {
      return NextResponse.json(
        {
          error:
            "No offline demo snapshot matches this custom query. Pick one of the 3 curated presets or switch execution mode to Live Run.",
        },
        { status: 404 },
      );
    }

    const collected = hydrateSnapshotIntoCollected(
      snapshot,
      input.targetDomain,
      input.competitorDomain,
    );

    return NextResponse.json({
      mode: "cached",
      snapshotId: snapshot.id,
      collected,
      pages: {
        target: snapshot.raw.targetMarkdown,
        winner: snapshot.raw.winnerMarkdown,
      },
    });
  }

  const collected = await collectFourSurfacesLive({
    query: input.query,
    country: input.country,
    targetDomain: input.targetDomain,
    competitorDomain: input.competitorDomain,
    bypassCache: input.forceRefresh,
  });

  // Pick top Organic #1 URL and first AI-cited URL distinct from target when possible.
  const firstOrganicUrl = collected.google.organicResults[0]?.link ?? "";
  const aiUrls = [
    ...collected.aiMode.references.map((r) => r.link),
    ...collected.aiOverview.references.map((r) => r.link),
  ].filter(Boolean);
  const firstAiWinnerUrl =
    aiUrls.find((u) => u !== firstOrganicUrl) ?? aiUrls[0] ?? "";

  const [targetScraped, winnerScraped] = await Promise.all([
    firstOrganicUrl
      ? scrapeMarkdownPageWithFallback({
          url: firstOrganicUrl,
          role: "target",
          bypassCache: input.forceRefresh,
        })
      : Promise.resolve(null),
    firstAiWinnerUrl
      ? scrapeMarkdownPageWithFallback({
          url: firstAiWinnerUrl,
          role: "winner",
          bypassCache: input.forceRefresh,
        })
      : Promise.resolve(null),
  ]);

  if (targetScraped) collected.surfacesMeta.push(targetScraped.meta);
  if (winnerScraped) collected.surfacesMeta.push(winnerScraped.meta);

  return NextResponse.json({
    mode: "live",
    collected,
    pages: {
      target: targetScraped
        ? { url: targetScraped.url, content: targetScraped.markdown }
        : null,
      winner: winnerScraped
        ? { url: winnerScraped.url, content: winnerScraped.markdown }
        : null,
    },
  });
}
