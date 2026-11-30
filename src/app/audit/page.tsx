import { CiteDiffWorkbench } from "@/components/audit/cite-diff-workbench";
import { getRecentTelemetry } from "@/lib/db";
import { executeAuditPipeline } from "@/lib/geo";
import { fetchAccountTelemetry } from "@/lib/scrapingdog";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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
    const telemetry = getRecentTelemetry(30);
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
    />
  );
}
