import { NextResponse } from "next/server";
import { z } from "zod";
import { consumeSubscriberCredits } from "@/lib/db";
import { fetchStudioMultiFormatScrape } from "@/lib/scrapingdog";
import {
  authenticateRequest,
  checkPaidQuotaAvailability,
  enforceRateLimit,
  extractClientIp,
  validateSafePublicUrl,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const StudioScrapeQuerySchema = z.object({
  url: z.string().trim().url(),
  dynamic: z.boolean().optional().default(false),
  forceRefresh: z.boolean().optional().default(false),
});

export async function GET(request: Request) {
  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;

  const rate = await enforceRateLimit(
    `studio:${auth.actor!.subscriberKey}:${extractClientIp(request)}`,
    20,
    60_000,
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = StudioScrapeQuerySchema.safeParse({
    url: searchParams.get("url") ?? "",
    dynamic: searchParams.get("dynamic") === "true",
    forceRefresh: searchParams.get("forceRefresh") === "true",
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Valid target url query parameter is required.",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  const urlCheck = await validateSafePublicUrl(parsed.data.url);
  if (!urlCheck.ok) {
    return NextResponse.json(
      { error: urlCheck.reason },
      { status: 400 },
    );
  }

  const enforceQuota = process.env.ZEROCITE_ENFORCE_AUTH_FOR_LIVE === "true";
  if (enforceQuota && auth.actor) {
    const needed = parsed.data.dynamic ? 5 : 1;
    const quotaError = await checkPaidQuotaAvailability(auth.actor, needed);
    if (quotaError) return quotaError;
  }

  const res = await fetchStudioMultiFormatScrape({
    url: urlCheck.url.toString(),
    dynamic: parsed.data.dynamic,
    bypassCache: parsed.data.forceRefresh,
  });

  if (!res.ok || !res.data) {
    return NextResponse.json(
      { error: res.error ?? "Failed to execute Scrapingdog Studio scrape." },
      { status: res.status || 502 },
    );
  }

  if (enforceQuota && auth.actor && !res.cacheHit && res.estimatedCredits > 0) {
    await consumeSubscriberCredits(auth.actor.subscriberKey, res.estimatedCredits);
  }

  return NextResponse.json(
    {
      cacheHit: res.cacheHit,
      estimatedCredits: res.estimatedCredits,
      latencyMs: res.latencyMs,
      ...res.data,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
