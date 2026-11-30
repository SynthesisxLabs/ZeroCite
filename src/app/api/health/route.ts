import { NextResponse } from "next/server";
import { getSupabaseAdminClient, isSupabaseServerConfigured } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isNonPlaceholderEnv(key: string): boolean {
  const val = process.env[key]?.trim();
  return Boolean(val && !val.includes("your_") && !val.endsWith("_here"));
}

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
          configured: isNonPlaceholderEnv("SCRAPINGDOG_API_KEY"),
        },
        razorpay: {
          configured:
            isNonPlaceholderEnv("RAZORPAY_KEY_ID") &&
            isNonPlaceholderEnv("RAZORPAY_KEY_SECRET") &&
            isNonPlaceholderEnv("RAZORPAY_WEBHOOK_SECRET"),
        },
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
