import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";

function isPublicConfigured(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.includes("your_") &&
    !trimmed.endsWith("_here")
  );
}

/**
 * Creates a cookie-backed Supabase SSR client for Route Handlers & Server Components.
 * Returns null gracefully when public Supabase env vars are absent.
 */
export async function createSupabaseSsrServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!isPublicConfigured(url) || !isPublicConfigured(anonKey)) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(url.trim(), anonKey.trim(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot mutate response headers; middleware handles refresh.
        }
      },
    },
  });
}
