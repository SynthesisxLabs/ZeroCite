import { NextResponse } from "next/server";
import { z } from "zod";
import { consumeSubscriberCredits } from "@/lib/db";
import {
  authenticateRequest,
  checkPaidQuotaAvailability,
  enforceRateLimit,
  extractClientIp,
} from "@/lib/security";
import type { ScrapingdogCallResult } from "./types";

const MediaQuerySchema = z.object({
  query: z.string().trim().min(2).max(240),
  country: z.enum(["in", "us", "uk", "gb"]).optional().default("in"),
  forceRefresh: z.boolean().optional().default(false),
});

/**
 * Shared hardened Next.js GET controller for Scrapingdog Studio media endpoints (/google_images, /google_videos).
 */
export async function handleStudioMediaGet<T>(
  request: Request,
  options: {
    bucketPrefix: "images" | "videos";
    resultField: "images" | "videos";
    errorMessage: string;
    fetcher: (params: {
      query: string;
      country: string;
      bypassCache: boolean;
    }) => Promise<ScrapingdogCallResult<T[]>>;
  },
) {
  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;

  const rate = await enforceRateLimit(
    `${options.bucketPrefix}:${auth.actor!.subscriberKey}:${extractClientIp(request)}`,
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
  const parsed = MediaQuerySchema.safeParse({
    query: searchParams.get("query") ?? "",
    country: searchParams.get("country") ?? "in",
    forceRefresh: searchParams.get("forceRefresh") === "true",
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid media search parameters.",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  const enforceQuota = process.env.ZEROCITE_ENFORCE_AUTH_FOR_LIVE === "true";
  if (enforceQuota && auth.actor) {
    const needed = options.bucketPrefix === "images" ? 10 : 5;
    const quotaError = await checkPaidQuotaAvailability(auth.actor, needed);
    if (quotaError) return quotaError;
  }

  const res = await options.fetcher({
    query: parsed.data.query,
    country: parsed.data.country,
    bypassCache: parsed.data.forceRefresh,
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: res.error ?? options.errorMessage },
      { status: res.status || 502 },
    );
  }

  if (enforceQuota && auth.actor && !res.cacheHit && res.estimatedCredits > 0) {
    await consumeSubscriberCredits(auth.actor.subscriberKey, res.estimatedCredits);
  }

  return NextResponse.json(
    {
      query: parsed.data.query,
      country: parsed.data.country,
      cacheHit: res.cacheHit,
      estimatedCredits: res.estimatedCredits,
      latencyMs: res.latencyMs,
      [options.resultField]: res.data ?? [],
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
