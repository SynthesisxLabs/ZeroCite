import { NextResponse } from "next/server";
import { listAuditRuns } from "@/lib/db";
import { computeAuditHistoryDiff } from "@/lib/geo";
import { normalizeDomain } from "@/lib/parsers";
import {
  authenticateRequest,
  enforceRouteRateLimit,
  resolveAuditReportForActor,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const rateError = await enforceRouteRateLimit(request, "audit_diff", 60, 60_000);
  if (rateError) return rateError;

  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;
  const actor = auth.actor!;

  const { searchParams } = new URL(request.url);
  const baselineId = searchParams.get("baselineId")?.trim();
  const currentId = searchParams.get("currentId")?.trim();
  const queryFilter = searchParams.get("query")?.trim().toLowerCase();
  const domainFilter = searchParams.get("targetDomain")?.trim();
  const normalizedDomainFilter = domainFilter
    ? normalizeDomain(domainFilter)
    : null;

  if (baselineId && currentId) {
    const [baselineRes, currentRes] = await Promise.all([
      resolveAuditReportForActor({ auditId: baselineId, actor }),
      resolveAuditReportForActor({ auditId: currentId, actor }),
    ]);

    if (!baselineRes.ok) {
      return NextResponse.json(
        { error: baselineRes.error },
        { status: baselineRes.status },
      );
    }
    if (!currentRes.ok) {
      return NextResponse.json(
        { error: currentRes.error },
        { status: currentRes.status },
      );
    }

    const diff = computeAuditHistoryDiff(baselineRes.report, currentRes.report);
    return NextResponse.json(
      { diff },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!queryFilter) {
    return NextResponse.json(
      {
        error:
          "Provide either baselineId & currentId, or query to compare the latest two runs.",
      },
      { status: 400 },
    );
  }

  const runs = await listAuditRuns({
    workspaceId: actor.workspaceId ?? undefined,
    userId: actor.workspaceId ? undefined : (actor.userId ?? undefined),
    limit: 50,
  });

  const matchingRuns = runs.filter((run) => {
    if (run.query.trim().toLowerCase() !== queryFilter) return false;
    if (normalizedDomainFilter) {
      const runDomain = run.targetDomain ? normalizeDomain(run.targetDomain) : "";
      return runDomain === normalizedDomainFilter;
    }
    return true;
  });

  if (matchingRuns.length < 2) {
    return NextResponse.json(
      {
        error: "Need at least two persisted audit runs for this query to compute a diff.",
        foundRuns: matchingRuns.length,
      },
      { status: 404 },
    );
  }

  // listAuditRuns returns newest-first; index 0 is current, index 1 is baseline.
  const [currentRun, baselineRun] = matchingRuns;
  const diff = computeAuditHistoryDiff(baselineRun.report, currentRun.report);
  return NextResponse.json(
    { diff },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
