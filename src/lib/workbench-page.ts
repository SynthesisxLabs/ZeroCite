import { redirect } from "next/navigation";
import { getRecentTelemetry, getUserDefaultWorkspaceId } from "@/lib/db";
import { executeAuditPipeline } from "@/lib/geo";
import { fetchAccountTelemetry } from "@/lib/scrapingdog";
import { createSupabaseSsrServerClient } from "@/lib/supabase/ssr";

/**
 * Resolves SSR Supabase session, optionally enforces login redirect,
 * and loads initial preset + workspace-scoped telemetry for workbench pages.
 */
export async function loadWorkbenchPageData(options: {
  routePath: "/audit" | "/dashboard";
  isDemoMode: boolean;
  requireAuth: boolean;
}) {
  let userEmail: string | null = null;
  let workspaceId: string | null = null;
  let authenticated = false;

  try {
    const ssr = await createSupabaseSsrServerClient();
    if (ssr) {
      const { data, error } = await ssr.auth.getUser();
      const user = data?.user;
      if (!error && user?.id) {
        authenticated = true;
        userEmail = typeof user.email === "string" ? user.email : "Member";
        workspaceId = await getUserDefaultWorkspaceId(user.id);
      }
    }
  } catch {
    authenticated = false;
  }

  if (options.requireAuth && !authenticated) {
    redirect(`/login?next=${encodeURIComponent(options.routePath)}`);
  }

  const [auditOutcome, initialAccount] = await Promise.all([
    executeAuditPipeline({
      query: "best payment gateway for Indian startups",
      targetDomain: "razorpay.com",
      competitorDomain: "cashfree.com",
      country: "in",
      mode: "cached",
    }),
    authenticated
      ? fetchAccountTelemetry()
      : Promise.resolve(null),
  ]);

  let initialLogs: Array<{
    id: number;
    endpoint: string;
    cache_hit: number;
    estimated_credits: number;
    latency_ms: number;
    status_code: number;
    created_at: number;
  }> = [];
  let initialSavedCredits = 0;

  if (authenticated && workspaceId) {
    try {
      const telemetry = await getRecentTelemetry(30, workspaceId);
      initialLogs = telemetry.logs;
      initialSavedCredits = telemetry.totalCreditsSavedByCache;
    } catch {
      initialLogs = [];
    }
  }

  return {
    initialReport: auditOutcome.ok ? auditOutcome.report : null,
    initialAccount,
    initialLogs,
    initialSavedCredits,
    userEmail,
    isDemoPreview: !authenticated,
  };
}
