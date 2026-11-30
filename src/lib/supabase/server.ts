import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

let adminClient: SupabaseClient<Database> | null = null;
let cachedEnvSignature: string | null = null;

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return (
    trimmed.length === 0 ||
    trimmed.includes("your_") ||
    trimmed.endsWith("_here")
  );
}

export function getSupabaseServerConfig(): {
  url: string;
  serviceRoleKey: string;
} | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (isPlaceholderValue(url) || isPlaceholderValue(serviceRoleKey)) {
    return null;
  }

  return { url: url!, serviceRoleKey: serviceRoleKey! };
}

/**
 * Reports whether the server-side Supabase Postgres backend is configured.
 * Notice unit tests can force in-memory mode by omitting SUPABASE_SERVICE_ROLE_KEY.
 */
export function isSupabaseServerConfigured(): boolean {
  return getSupabaseServerConfig() !== null;
}

/**
 * Returns a memoized server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Returns null gracefully when Supabase credentials are not configured (e.g. unit tests / offline OSS dev).
 */
export function getSupabaseAdminClient(): SupabaseClient<Database> | null {
  const config = getSupabaseServerConfig();
  if (!config) {
    return null;
  }

  const signature = `${config.url}::${config.serviceRoleKey}`;
  if (adminClient && cachedEnvSignature === signature) {
    return adminClient;
  }

  adminClient = createClient<Database>(config.url, config.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedEnvSignature = signature;
  return adminClient;
}

export function resetSupabaseAdminClientForTests(): void {
  adminClient = null;
  cachedEnvSignature = null;
}
