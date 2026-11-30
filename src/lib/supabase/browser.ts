import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

let browserClient: SupabaseClient<Database> | null = null;

function isValidPublicValue(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.includes("your_") &&
    !trimmed.endsWith("_here")
  );
}

/**
 * Returns a browser-safe Supabase client using the publishable anon key (respects RLS).
 * Never reads SUPABASE_SERVICE_ROLE_KEY.
 */
export function getSupabaseBrowserClient(): SupabaseClient<Database> | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!isValidPublicValue(url) || !isValidPublicValue(anonKey)) {
    return null;
  }

  if (!browserClient) {
    browserClient = createClient<Database>(url.trim(), anonKey.trim());
  }

  return browserClient;
}
