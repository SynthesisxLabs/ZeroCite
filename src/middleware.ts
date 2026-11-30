import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isConfiguredValue } from "@/lib/env";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const isDashboardRequest =
    request.nextUrl.pathname === "/dashboard" ||
    request.nextUrl.pathname.startsWith("/dashboard/");
  const isDemoQuery = request.nextUrl.searchParams.get("demo") === "1";

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!isConfiguredValue(url) || !isConfiguredValue(anonKey)) {
    if (isDashboardRequest && !isDemoQuery) {
      return NextResponse.redirect(
        new URL("/login?next=%2Fdashboard", request.url),
      );
    }
    return response;
  }

  const supabase = createServerClient(url.trim(), anonKey.trim(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({
          request: { headers: request.headers },
        });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  let isAuthenticated = false;
  try {
    const { data, error } = await supabase.auth.getClaims();
    isAuthenticated = Boolean(!error && data?.claims?.sub);
  } catch {
    isAuthenticated = false;
  }

  if (isDashboardRequest && !isDemoQuery && !isAuthenticated) {
    const redirectUrl = new URL("/login?next=%2Fdashboard", request.url);
    const redirectResponse = NextResponse.redirect(redirectUrl);
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
