import { getMemoryStore } from "@/lib/db";
import { getSupabaseAdminClient } from "@/lib/supabase";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Distributed Postgres rate limiter via Supabase `check_rate_limit` RPC for Vercel
 * multi-instance deployments, with deterministic sliding-window in-memory fallback.
 */
export async function enforceRateLimit(
  bucketKey: string,
  limit = 60,
  windowMs = 60_000,
): Promise<RateLimitResult> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc("check_rate_limit", {
        p_bucket_key: bucketKey,
        p_limit: limit,
        p_window_ms: windowMs,
      });

      const row = Array.isArray(data) ? data[0] : undefined;
      if (!error && row) {
        return {
          allowed: Boolean(row.allowed),
          limit,
          remaining: Number(row.remaining ?? 0),
          retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
        };
      }
    } catch {
      // Fall back safely to process-local rate limit if Postgres is unreachable.
    }
  }

  const now = Date.now();
  const windowStart = now - windowMs;
  const store = getMemoryStore().rateLimits;

  const existing = (store.get(bucketKey) ?? []).filter((ts) => ts > windowStart);
  if (existing.length >= limit) {
    const oldest = existing[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000),
    );
    store.set(bucketKey, existing);
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  existing.push(now);
  store.set(bucketKey, existing);

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - existing.length),
    retryAfterSeconds: 0,
  };
}

export function extractClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    return parts[parts.length - 1] || "unknown";
  }
  return "local";
}

export async function enforceRouteRateLimit(
  request: Request,
  bucketPrefix: string,
  limit = 60,
  windowMs = 60_000,
): Promise<Response | null> {
  const ip = extractClientIp(request);
  const rate = await enforceRateLimit(`${bucketPrefix}:${ip}`, limit, windowMs);
  if (!rate.allowed) {
    return new Response(
      JSON.stringify({ error: "Rate limit exceeded. Please retry shortly." }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(rate.retryAfterSeconds),
        },
      },
    );
  }
  return null;
}
