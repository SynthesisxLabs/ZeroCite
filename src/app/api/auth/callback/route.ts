import { NextResponse } from "next/server";
import { sanitizeAuthRedirectPath } from "@/lib/security";
import { createSupabaseSsrServerClient } from "@/lib/supabase/ssr";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code")?.trim();
  const rawNext = sanitizeAuthRedirectPath(
    requestUrl.searchParams.get("next"),
    requestUrl.origin,
  );
  const nextPath =
    rawNext === "/" || rawNext === "/login" ? "/dashboard" : rawNext;

  if (!code) {
    return NextResponse.redirect(
      new URL("/login?authError=missing_code", requestUrl.origin),
    );
  }

  const supabase = await createSupabaseSsrServerClient();
  if (!supabase) {
    return NextResponse.redirect(
      new URL("/login?authError=supabase_unconfigured", requestUrl.origin),
    );
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      new URL("/login?authError=exchange_failed", requestUrl.origin),
    );
  }

  return NextResponse.redirect(new URL(nextPath, requestUrl.origin));
}
