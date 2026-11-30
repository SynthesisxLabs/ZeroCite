import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isConfiguredValue } from "@/lib/env";
import type { Database } from "./database.types";

let adminClient: SupabaseClient<Database> | null = null;
let cachedEnvSignature: string | null = null;

export function getSupabaseServerConfig(): {
  url: string;
  serviceRoleKey: string;
} | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!isConfiguredValue(url) || !isConfiguredValue(serviceRoleKey)) {
    return null;
  }

  return { url: url.trim(), serviceRoleKey: serviceRoleKey.trim() };
}

export function isSupabaseServerConfigured(): boolean {
  return getSupabaseServerConfig() !== null;
}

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
