import { describe, expect, it } from "vitest";
import {
  executeAuditPipeline,
  runQuantitativeBenchmark,
} from "@/lib/geo";

describe("Quantitative GEO benchmark calibration, parser F1 & PAWC uplift", () => {
  it("achieves high entity extraction F1, AUROC, Spearman rho, and statistically significant patch uplift", () => {
    const bench = runQuantitativeBenchmark();

    expect(bench.corpusStats.pageCases).toBeGreaterThanOrEqual(20);
    expect(bench.corpusStats.intentsCovered).toBe(5);
    expect(bench.corpusStats.regionsCovered).toBe(3);

    // Track A: Parser F1
    expect(bench.parserEvaluation.f1).toBeGreaterThanOrEqual(0.95);
    expect(bench.parserEvaluation.falsePositives).toBe(0);
    expect(bench.parserEvaluation.sentimentAccuracy).toBeGreaterThanOrEqual(0.9);

    // Track B: CiteScore discriminates cited winners vs uncited paradox pages
    expect(bench.predictiveMetrics.auroc).toBeGreaterThanOrEqual(0.9);
    expect(bench.predictiveMetrics.spearmanRho).toBeGreaterThanOrEqual(0.7);
    expect(bench.predictiveMetrics.brierScore).toBeLessThanOrEqual(0.2);
    expect(bench.predictiveMetrics.citeScoreSeparation).toBeGreaterThanOrEqual(35);

    // Track C & D: Leave-one-out ablation & paired Wilcoxon patch uplift
    expect(bench.signalAblation).toHaveLength(6);
    expect(bench.counterfactualUplift.sampleCount).toBeGreaterThanOrEqual(10);
    expect(bench.counterfactualUplift.meanDeltaCiteScore).toBeGreaterThanOrEqual(30);
    expect(bench.counterfactualUplift.wilcoxonPValue).toBeLessThan(0.01);
  });

  it("populates real CiteScore (0-100), PAWC %, and MRR across audit reports", async () => {
    const res = await executeAuditPipeline({
      query: "best payment gateway for Indian startups",
      auditScope: "compare",
      targetDomain: "razorpay.com",
      competitorDomain: "cashfree.com",
      country: "in",
      mode: "cached",
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const q = res.report.quantitativeMetrics;
    expect(q).toBeDefined();
    expect(q?.targetCiteScore).not.toBeNull();
    expect(q?.winnerCiteScore).not.toBeNull();
    expect((q?.winnerCiteScore ?? 0) > (q?.targetCiteScore ?? 100)).toBe(true);
    expect((q?.simulatedCiteScore ?? 0) > (q?.targetCiteScore ?? 100)).toBe(true);
    expect((q?.winnerPawcPercent ?? 0) + (q?.rivalPawcPercent ?? 0)).toBeGreaterThan(0);
    expect((q?.winnerMrr ?? 0)).toBeGreaterThan(0);
    expect((q?.rivalMrr ?? 0)).toBeGreaterThan(0);
  });
});
