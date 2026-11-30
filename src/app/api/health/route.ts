import { NextResponse } from "next/server";
import { isConfiguredValue } from "@/lib/env";
import { getSupabaseAdminClient, isSupabaseServerConfigured } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const supabaseConfigured = isSupabaseServerConfigured();
  let supabaseReachable = false;
  let supabaseLatencyMs: number | null = null;
  let supabaseError: string | undefined;

  if (supabaseConfigured) {
    const start = Date.now();
    try {
      const client = getSupabaseAdminClient();
      if (client) {
        const { error } = await client
          .from("cache_entries")
          .select("cache_key")
          .limit(1);
        supabaseLatencyMs = Date.now() - start;
        if (error) {
          supabaseError = error.message;
        } else {
          supabaseReachable = true;
        }
      }
    } catch (err) {
      supabaseLatencyMs = Date.now() - start;
      supabaseError = err instanceof Error ? err.message : "Database ping failed";
    }
  }

  const healthy = !supabaseConfigured || supabaseReachable;

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      services: {
        supabase: {
          configured: supabaseConfigured,
          reachable: supabaseReachable,
          latencyMs: supabaseLatencyMs,
          ...(supabaseError ? { error: supabaseError } : {}),
        },
        scrapingdog: {
          configured: isConfiguredValue(process.env.SCRAPINGDOG_API_KEY),
        },
        razorpay: {
          configured:
            isConfiguredValue(process.env.RAZORPAY_KEY_ID) &&
            isConfiguredValue(process.env.RAZORPAY_KEY_SECRET) &&
            isConfiguredValue(process.env.RAZORPAY_WEBHOOK_SECRET),
        },
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
