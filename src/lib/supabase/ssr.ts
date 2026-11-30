import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { isConfiguredValue } from "@/lib/env";
import type { Database } from "./database.types";

export async function createSupabaseSsrServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!isConfiguredValue(url) || !isConfiguredValue(anonKey)) {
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
          // Middleware refreshes cookies on Server Component reads.
        }
      },
    },
  });
}
