"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, Loader2, RefreshCw, Sparkles, TrendingUp } from "lucide-react";
import type { AuditReportPayload } from "@/lib/geo/types";
import type { QuantitativeBenchmarkReport } from "@/lib/geo/benchmark";

interface Props {
  report: AuditReportPayload | null;
}

export function TesseraBenchmarkView({ report }: Props) {
  const [bench, setBench] = useState<QuantitativeBenchmarkReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBenchmark = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/benchmark", { cache: "no-store" });
      if (!res.ok) throw new Error(`Benchmark HTTP ${res.status}`);
      const data = (await res.json()) as QuantitativeBenchmarkReport;
      setBench(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load quantitative benchmark.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBenchmark();
  }, [loadBenchmark]);

  const q = report?.quantitativeMetrics;
  const isCompare = report?.auditScope === "compare" && Boolean(report?.competitorDomain);
  const targetDomainLabel =
    report?.targetDomain || report?.topParadoxDomain?.domain || "Target";
  const rivalDomainLabel =
    report?.competitorDomain || report?.topAiWinnerDomain?.domain || "Rival";

  const activeAiSurfaceCount = report
    ? Math.max(
        1,
        (report.aiOverviewAnswer || report.preview.aiOverviewRefs.length > 0 ? 1 : 0) +
          (report.aiModeAnswer || report.preview.aiModeRefs.length > 0 ? 1 : 0) +
          (report.chatGptAnswer ? 1 : 0),
      )
    : 3;

  // Pin Target & Rival rows cleanly in the visible table so both sides of a comparison never drop below fold
  const visibleMatrixRows = report
    ? (() => {
        const pinned: typeof report.matrix = [];
        const seen = new Set<string>();
        const pushRow = (dom?: string) => {
          if (!dom || seen.has(dom)) return;
          const match = report.matrix.find((r) => r.domain === dom);
          if (match) {
            pinned.push(match);
            seen.add(dom);
          }
        };
        pushRow(report.targetDomain);
        pushRow(report.competitorDomain);
        pushRow(report.topAiWinnerDomain?.domain);
        for (const r of report.matrix) {
          if (pinned.length >= 8) break;
          if (!seen.has(r.domain)) {
            pinned.push(r);
            seen.add(r.domain);
          }
        }
        return pinned;
      })()
    : [];

  return (
    <div className="mt-4 space-y-4">
      {/* Live Current Query Quantitative Metrics */}
      {report && q && (
        <section
          aria-label="Current query quantitative visibility metrics"
          className="rounded-xl border border-white/[0.08] bg-[#19191c] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
            <div>
              <h2 className="text-xs font-semibold text-[#f4f4f5]">
                Live Audit Quantitative Visibility Metrics
              </h2>
              <p className="text-[11px] text-[#a1a1aa]">
                Continuous CiteScore (0–100), Position-Adjusted Word Count (PAWC %, arXiv:2311.09735), and MRR for{" "}
                <span className="font-mono text-[#e4e4e7]">&ldquo;{report.query}&rdquo;</span>
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-[#222226] px-2.5 py-0.5 font-mono text-[10.5px] text-[#93c5fd]">
              Scope: {report.auditScope ?? "compare"}
            </span>
          </div>

          {q.targetScrapeError && (
            <div
              role="status"
              className="mt-3 rounded-lg border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-[11px] text-amber-200"
            >
              <strong>Target Scrape Notice ({targetDomainLabel}):</strong>{" "}
              {q.targetScrapeError}
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-lg border border-white/[0.07] bg-[#141416] p-3">
              <div className="truncate text-[11px] text-[#93c5fd]">
                Target · {targetDomainLabel}
              </div>
              <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                {q.targetCiteScore !== null ? (
                  <>
                    {q.targetCiteScore}
                    <span className="text-xs text-[#71717a]">/100</span>
                  </>
                ) : (
                  <span className="text-sm text-amber-300">Unreachable</span>
                )}
              </div>
              <div className="mt-1 text-[10.5px] text-[#34d399]">
                Patch target: {q.simulatedCiteScore ?? "—"}/100
              </div>
            </div>

            <div className="rounded-lg border border-white/[0.07] bg-[#141416] p-3">
              <div className="truncate text-[11px] text-[#fdba74]">
                {isCompare ? `Rival · ${rivalDomainLabel}` : `AI Winner · ${report.topAiWinnerDomain?.domain ?? "Auto"}`}
              </div>
              <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                {isCompare && q.rivalCiteScore !== null && q.rivalCiteScore !== undefined ? (
                  <>
                    {q.rivalCiteScore}
                    <span className="text-xs text-[#71717a]">/100</span>
                  </>
                ) : q.winnerCiteScore !== null ? (
                  <>
                    {q.winnerCiteScore}
                    <span className="text-xs text-[#71717a]">/100</span>
                  </>
                ) : (
                  <span className="text-sm text-amber-300">Unreachable</span>
                )}
              </div>
              <div className="mt-1 truncate text-[10.5px] text-[#a1a1aa]">
                AI Winner ({report.topAiWinnerDomain?.domain ?? "—"}):{" "}
                {q.winnerCiteScore ?? "—"}/100
              </div>
            </div>

            <div className="rounded-lg border border-white/[0.07] bg-[#141416] p-3">
              <div className="text-[11px] text-[#a1a1aa]">
                Answer Share (PAWC)
              </div>
              <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                {q.targetPawcPercent}%{" "}
                <span className="text-xs font-normal text-[#71717a]">
                  vs {isCompare ? q.rivalPawcPercent : q.winnerPawcPercent}%
                </span>
              </div>
              <div className="mt-1 text-[10.5px] text-[#a1a1aa]">
                {isCompare
                  ? `${rivalDomainLabel}: ${q.rivalPawcPercent}% · Winner: ${q.winnerPawcPercent}%`
                  : `AI Leader PAWC: ${q.winnerPawcPercent}%`}
              </div>
            </div>

            <div className="rounded-lg border border-white/[0.07] bg-[#141416] p-3">
              <div className="text-[11px] text-[#a1a1aa]">Reciprocal Rank (MRR)</div>
              <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                {q.targetMrr.toFixed(2)}{" "}
                <span className="text-xs font-normal text-[#71717a]">
                  vs {(isCompare ? (q.rivalMrr ?? q.winnerMrr) : q.winnerMrr).toFixed(2)}
                </span>
              </div>
              <div className="mt-1 text-[10.5px] text-[#93c5fd]">
                {isCompare
                  ? `${rivalDomainLabel} MRR ${(q.rivalMrr ?? 0).toFixed(2)}`
                  : `Positive Ratio: ${Math.round(q.positiveMentionRatio * 100)}%`}
              </div>
            </div>
          </div>

          {/* Top Domain PAWC & MRR Breakdown (Target & Rival pinned clearly) */}
          <div className="mt-3 overflow-x-auto rounded-lg border border-white/[0.07]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#141416] text-[10.5px] uppercase text-[#a1a1aa]">
                <tr>
                  <th className="px-3 py-2">Domain</th>
                  <th className="px-3 py-2">Organic</th>
                  <th className="px-3 py-2">AI Hits</th>
                  <th className="px-3 py-2">PAWC Share</th>
                  <th className="px-3 py-2">MRR (0–1)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] bg-[#161619]">
                {visibleMatrixRows.map((row) => {
                  const isTargetRow = row.domain === report.targetDomain;
                  const isRivalRow = row.domain === report.competitorDomain;
                  return (
                    <tr key={row.domain}>
                      <td className="px-3 py-2 font-mono text-white">
                        <span className="inline-flex items-center gap-1.5">
                          <span>{row.domain}</span>
                          {isTargetRow && (
                            <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#93c5fd]">
                              Target
                            </span>
                          )}
                          {isRivalRow && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#fdba74]">
                              Rival
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-[#a1a1aa]">
                        {row.organicRank ? `#${row.organicRank}` : "—"}
                      </td>
                      <td className="px-3 py-2 font-mono text-[#a1a1aa]">
                        {row.aiSurfaceCount}/{activeAiSurfaceCount}
                      </td>
                      <td className="px-3 py-2 font-mono text-[#93c5fd]">
                        {(row.pawcShare ?? 0).toFixed(1)}%
                      </td>
                      <td className="px-3 py-2 font-mono text-[#e4e4e7]">
                        {(row.mrr ?? 0).toFixed(3)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Validated Stratified Quantitative Benchmark Suite */}
      <section
        aria-label="Stratified Quantitative GEO Benchmark Corpus"
        className="rounded-xl border border-white/[0.08] bg-[#19191c] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#3b82f6]" aria-hidden="true" />
            <div>
              <h2 className="text-xs font-semibold text-[#f4f4f5]">
                ZeroCite Calibrated GEO Benchmark Suite
              </h2>
              <p className="text-[11px] text-[#a1a1aa]">
                Stratified across{" "}
                {bench?.corpusStats.pageCases ?? 24} pages (
                {bench?.corpusStats.intentsCovered ?? 5} intents ×{" "}
                {bench?.corpusStats.regionsCovered ?? 3} regions) &amp;{" "}
                {bench?.corpusStats.chatGoldCases ?? 8} gold entity cases
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadBenchmark()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#222226] px-3 text-xs font-medium text-white hover:bg-[#2c2c32] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Re-run Suite</span>
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-950/30 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {bench && (
          <div className="mt-4 space-y-4">
            {/* Top 4 Statistical Validation KPIs */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-lg border border-white/[0.07] bg-[#141416] p-3">
                <div className="flex items-center justify-between text-[11px] text-[#a1a1aa]">
                  <span>Parser Entity F1</span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#34d399]" aria-hidden="true" />
                </div>
                <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                  {bench.parserEvaluation.f1.toFixed(3)}
                </div>
                <div className="mt-1 text-[10.5px] text-[#a1a1aa]">
                  P {bench.parserEvaluation.precision.toFixed(3)} · R{" "}
                  {bench.parserEvaluation.recall.toFixed(3)} · FP{" "}
                  {bench.parserEvaluation.falsePositives}
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.07] bg-[#141416] p-3">
                <div className="flex items-center justify-between text-[11px] text-[#a1a1aa]">
                  <span>Discrimination (AUROC)</span>
                  <TrendingUp className="h-3.5 w-3.5 text-[#3b82f6]" aria-hidden="true" />
                </div>
                <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                  {bench.predictiveMetrics.auroc.toFixed(3)}
                </div>
                <div className="mt-1 text-[10.5px] text-[#a1a1aa]">
                  NDCG@2 {bench.predictiveMetrics.ndcgAt2.toFixed(3)} · Sep +
                  {bench.predictiveMetrics.citeScoreSeparation}
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.07] bg-[#141416] p-3">
                <div className="text-[11px] text-[#a1a1aa]">
                  Spearman ρ (CiteScore ↔ PAWC)
                </div>
                <div className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                  {bench.predictiveMetrics.spearmanRho.toFixed(3)}
                </div>
                <div className="mt-1 text-[10.5px] text-[#a1a1aa]">
                  Brier {bench.predictiveMetrics.brierScore} · ECE{" "}
                  {bench.predictiveMetrics.ece}
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.07] bg-[#141416] p-3">
                <div className="flex items-center justify-between text-[11px] text-[#a1a1aa]">
                  <span>Counterfactual Patch Δ</span>
                  <Sparkles className="h-3.5 w-3.5 text-[#f97316]" aria-hidden="true" />
                </div>
                <div className="mt-1 font-mono text-xl font-semibold text-[#34d399] tabular-nums">
                  +{bench.counterfactualUplift.meanDeltaCiteScore}
                </div>
                <div className="mt-1 text-[10.5px] text-[#a1a1aa]">
                  95% CI [{bench.counterfactualUplift.ci95Low},{" "}
                  {bench.counterfactualUplift.ci95High}] · p=
                  {bench.counterfactualUplift.wilcoxonPValue}
                </div>
              </div>
            </div>

            {/* Signal Ablation + Calibration Curve */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-white/[0.07] bg-[#141416] p-3">
                <h3 className="text-xs font-semibold text-white">
                  Leave-One-Signal-Out Ablation
                </h3>
                <p className="mb-2 text-[10.5px] text-[#71717a]">
                  Spearman ρ sensitivity when omitting each signal from CiteScore
                </p>
                <div className="divide-y divide-white/[0.06] text-xs">
                  {bench.signalAblation.map((ab) => (
                    <div
                      key={ab.signal}
                      className="flex items-center justify-between py-1.5"
                    >
                      <span className="font-mono text-[#e4e4e7]">
                        {ab.signal}
                      </span>
                      <span className="font-mono text-[11px] text-[#a1a1aa] tabular-nums">
                        AUROC {ab.ablatedAuroc.toFixed(3)} · ρ{" "}
                        {ab.ablatedRho.toFixed(3)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-white/[0.07] bg-[#141416] p-3">
                <h3 className="text-xs font-semibold text-white">
                  Calibration Curve &amp; Intent Breakdown
                </h3>
                <p className="mb-2 text-[10.5px] text-[#71717a]">
                  Mean AI-Cited vs Uncited CiteScore across 5 search intents
                </p>
                <div className="divide-y divide-white/[0.06] text-xs">
                  {bench.intentBreakdown.map((row) => (
                    <div
                      key={row.intent}
                      className="flex items-center justify-between py-1.5"
                    >
                      <span className="font-mono text-[#e4e4e7]">
                        {row.intent} ({row.cases})
                      </span>
                      <span className="font-mono text-[11px] tabular-nums">
                        <span className="text-[#34d399]">
                          {row.meanCitedScore}
                        </span>{" "}
                        <span className="text-[#71717a]">vs</span>{" "}
                        <span className="text-[#fca5a5]">
                          {row.meanUncitedScore}
                        </span>{" "}
                        <span className="text-[#93c5fd]">
                          (+{row.meanPatchGain})
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
