import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAuditDiff } from "@/app/api/audit/diff/route";
import { POST as postMcp, GET as getMcp } from "@/app/api/mcp/route";
import {
  issueWorkspaceApiKey,
  resetStoreForTests,
  saveAuditRun,
} from "@/lib/db";
import { computeAuditHistoryDiff, executeAuditPipeline } from "@/lib/geo";
import type { AuditReportPayload } from "@/lib/geo/types";
import { resetSupabaseAdminClientForTests } from "@/lib/supabase";

describe("Phase 3: Citation History Diff, Regression Alerts & ZeroCite MCP", () => {
  beforeEach(() => {
    resetStoreForTests();
    resetSupabaseAdminClientForTests();
    vi.unstubAllEnvs();
  });

  it("computes citation gains, AEO answerBox changes, and regressions cleanly", async () => {
    const presetRes = await executeAuditPipeline({
      query: "best payment gateway for Indian startups",
      targetDomain: "razorpay.com",
      competitorDomain: "cashfree.com",
      country: "in",
      mode: "cached",
    });
    expect(presetRes.ok).toBe(true);
    if (!presetRes.ok) return;

    const baseline: AuditReportPayload = {
      ...presetRes.report,
      auditId: "audit_baseline_1",
      generatedAt: Date.now() - 86_400_000,
      answerBox: null,
    };

    const improved: AuditReportPayload = {
      ...presetRes.report,
      auditId: "audit_improved_2",
      generatedAt: Date.now(),
      overlapPercent: baseline.overlapPercent + 12,
      answerBox: {
        type: "featured_snippet",
        title: "Razorpay Pricing",
        link: "https://razorpay.com/pricing",
        domain: "razorpay.com",
        snippet: "Razorpay charges 2% per transaction.",
      },
      matrix: baseline.matrix.map((row) =>
        row.domain === "razorpay.com"
          ? { ...row, aiOverviewCited: true, aiSurfaceCount: row.aiSurfaceCount + 1 }
          : row,
      ),
      quantitativeMetrics: baseline.quantitativeMetrics
        ? {
            ...baseline.quantitativeMetrics,
            targetCiteScore: (baseline.quantitativeMetrics.targetCiteScore ?? 40) + 22,
          }
        : undefined,
    };

    const gainDiff = computeAuditHistoryDiff(baseline, improved);
    expect(gainDiff.overlapDelta).toBe(12);
    expect(gainDiff.targetCiteScoreDelta).toBe(22);
    expect(gainDiff.targetAiSurfaceDelta).toBe(1);
    expect(gainDiff.answerBoxChange).toBe("gained");
    expect(gainDiff.regressionDetected).toBe(false);

    const regressed: AuditReportPayload = {
      ...improved,
      auditId: "audit_regressed_3",
      answerBox: null,
      matrix: improved.matrix.map((row) =>
        row.domain === "razorpay.com"
          ? { ...row, aiOverviewCited: false, aiModeCited: false, aiSurfaceCount: 0 }
          : row,
      ),
    };

    const lossDiff = computeAuditHistoryDiff(improved, regressed);
    expect(lossDiff.answerBoxChange).toBe("lost");
    expect(lossDiff.targetAiSurfaceDelta).toBeLessThan(0);
    expect(lossDiff.regressionDetected).toBe(true);
  });

  it("serves GET /api/audit/diff with workspace API key auth and rejects unauthenticated calls", async () => {
    const unauthRes = await getAuditDiff(
      new Request("http://localhost:3000/api/audit/diff?query=test"),
    );
    expect(unauthRes.status).toBe(401);

    const issued = await issueWorkspaceApiKey({
      createdBy: "user_phase3_1",
      workspaceId: "ws_phase3_1",
      name: "Phase3 Key",
    });

    const presetRes = await executeAuditPipeline({
      query: "best payment gateway for Indian startups",
      targetDomain: "razorpay.com",
      competitorDomain: "cashfree.com",
      country: "in",
      mode: "cached",
    });
    expect(presetRes.ok).toBe(true);
    if (!presetRes.ok) return;

    await saveAuditRun(
      {
        ...presetRes.report,
        auditId: "run_old",
        generatedAt: Date.now() - 10_000,
      },
      { userId: "user_phase3_1", workspaceId: "ws_phase3_1" },
    );
    await saveAuditRun(
      {
        ...presetRes.report,
        auditId: "run_new",
        generatedAt: Date.now(),
        overlapPercent: presetRes.report.overlapPercent + 5,
      },
      { userId: "user_phase3_1", workspaceId: "ws_phase3_1" },
    );

    const diffRes = await getAuditDiff(
      new Request(
        "http://localhost:3000/api/audit/diff?baselineId=run_old&currentId=run_new",
        {
          headers: { authorization: `Bearer ${issued.plaintextKey}` },
        },
      ),
    );
    expect(diffRes.status).toBe(200);
    const body = (await diffRes.json()) as { diff: { overlapDelta: number } };
    expect(body.diff.overlapDelta).toBe(5);
  });

  it("exposes GET/POST /api/mcp for initialize, tools/list, score_page_markdown, and run_aeo_geo_audit", async () => {
    const discoveryRes = await getMcp();
    expect(discoveryRes.status).toBe(200);
    const discovery = (await discoveryRes.json()) as {
      tools: Array<{ name: string }>;
    };
    expect(discovery.tools.map((t) => t.name)).toContain("run_aeo_geo_audit");
    expect(discovery.tools.map((t) => t.name)).toContain("score_page_markdown");

    const unauthMcp = await postMcp(
      new Request("http://localhost:3000/api/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
    );
    expect(unauthMcp.status).toBe(401);

    const issued = await issueWorkspaceApiKey({
      createdBy: "user_mcp_1",
      workspaceId: "ws_mcp_1",
      name: "MCP Client",
    });

    const initRes = await postMcp(
      new Request("http://localhost:3000/api/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${issued.plaintextKey}`,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
      }),
    );
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as {
      result: { serverInfo: { name: string } };
    };
    expect(initJson.result.serverInfo.name).toBe("zerocite-mcp");

    const scoreRes = await postMcp(
      new Request("http://localhost:3000/api/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${issued.plaintextKey}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: {
            name: "score_page_markdown",
            arguments: {
              url: "https://acme.dev/docs",
              query: "acme pricing",
              markdown:
                "## Pricing Overview\n\nAcme costs $29/mo with 99.99% uptime SLA, 10ms latency, 500GB bandwidth, 100k requests, and 24h support in 2026.\n\nAccording to [SOC2 Report](https://trust.acme.dev/soc2), controls are verified.",
            },
          },
        }),
      }),
    );
    expect(scoreRes.status).toBe(200);
    const scoreJson = (await scoreRes.json()) as {
      result: { structuredContent: { totalScore: number; citeScore: number } };
    };
    expect(scoreJson.result.structuredContent.totalScore).toBeGreaterThanOrEqual(2);
    expect(scoreJson.result.structuredContent.citeScore).toBeGreaterThan(0);

    const auditRes = await postMcp(
      new Request("http://localhost:3000/api/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${issued.plaintextKey}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: {
            name: "run_aeo_geo_audit",
            arguments: {
              query: "best payment gateway for Indian startups",
              targetDomain: "razorpay.com",
              competitorDomain: "cashfree.com",
              country: "in",
              mode: "cached",
            },
          },
        }),
      }),
    );
    expect(auditRes.status).toBe(200);
    const auditJson = (await auditRes.json()) as {
      result: {
        structuredContent: {
          topParadoxDomain: { domain: string } | null;
          totalEstimatedCredits: number;
        };
      };
    };
    expect(auditJson.result.structuredContent.topParadoxDomain?.domain).toBe(
      "razorpay.com",
    );
    expect(auditJson.result.structuredContent.totalEstimatedCredits).toBe(0);
  });
});
