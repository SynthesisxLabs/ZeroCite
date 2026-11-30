import { redirect } from "next/navigation";
import { CiteDiffWorkbench } from "@/components/audit/cite-diff-workbench";
import { getRecentTelemetry, getUserDefaultWorkspaceId } from "@/lib/db";
import { executeAuditPipeline } from "@/lib/geo";
import { fetchAccountTelemetry } from "@/lib/scrapingdog";
import { createSupabaseSsrServerClient } from "@/lib/supabase/ssr";

export const dynamic = "force-dynamic";

interface AuditPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AuditPage({ searchParams }: AuditPageProps) {
  const params = await searchParams;
  const isDemoMode = params.demo === "1";

  let userEmail: string | null = null;
  let workspaceId: string | null = null;
  let authenticated = false;

  try {
    const ssr = await createSupabaseSsrServerClient();
    if (ssr) {
      const { data, error } = await ssr.auth.getClaims();
      const claims = data?.claims;
      if (!error && claims?.sub) {
        authenticated = true;
        userEmail = typeof claims.email === "string" ? claims.email : "Member";
        workspaceId = await getUserDefaultWorkspaceId(claims.sub);
      }
    }
  } catch {
    authenticated = false;
  }

  // Unauthenticated visitors without demo mode → send to landing page with auth intent
  if (!authenticated && !isDemoMode) {
    redirect("/?next=/audit");
  }

  const [auditOutcome, initialAccount] = await Promise.all([
    executeAuditPipeline({
      query: "best payment gateway for Indian startups",
      targetDomain: "razorpay.com",
      competitorDomain: "cashfree.com",
      country: "in",
      mode: "cached",
    }),
    fetchAccountTelemetry(),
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

  try {
    const telemetry = await getRecentTelemetry(30, workspaceId);
    initialLogs = telemetry.logs;
    initialSavedCredits = telemetry.totalCreditsSavedByCache;
  } catch {
    initialLogs = [];
  }

  return (
    <CiteDiffWorkbench
      initialReport={auditOutcome.ok ? auditOutcome.report : null}
      initialAccount={initialAccount}
      initialLogs={initialLogs}
      initialSavedCredits={initialSavedCredits}
      userEmail={userEmail}
      isDemoPreview={!authenticated && isDemoMode}
    />
  );
}
