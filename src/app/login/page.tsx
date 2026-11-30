import { redirect } from "next/navigation";
import { WelcomeLanding } from "@/components/WelcomeLanding";
import { sanitizeAuthRedirectPath } from "@/lib/security";
import { createSupabaseSsrServerClient } from "@/lib/supabase/ssr";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : "/dashboard";
  const sanitized = sanitizeAuthRedirectPath(rawNext, "https://zerocite.local");
  const nextPath =
    sanitized === "/" || sanitized === "/login" ? "/dashboard" : sanitized;
  const authError =
    typeof params.authError === "string" ? params.authError : null;

  let supabaseConfigured = false;
  try {
    const ssr = await createSupabaseSsrServerClient();
    if (ssr) {
      supabaseConfigured = true;
      const { data, error } = await ssr.auth.getClaims();
      if (!error && data?.claims?.sub) {
        redirect(nextPath);
      }
    }
  } catch {
    // Render auth portal gracefully when SSR cookies or Supabase auth are unavailable.
  }

  return (
    <WelcomeLanding
      nextPath={nextPath}
      initialAuthError={authError}
      supabaseConfigured={supabaseConfigured}
    />
  );
}
