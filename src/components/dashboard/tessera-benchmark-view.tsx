"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RiBarChartBoxLine,
  RiCheckboxCircleLine,
  RiLineChartLine,
  RiRefreshLine,
  RiSparkling2Line,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import type { QuantitativeBenchmarkReport } from "@/lib/geo/benchmark";
import type { AuditReportPayload } from "@/lib/geo/types";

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
    <div className="space-y-5">
      {/* Live Current Query Quantitative Metrics */}
      {report && q && (
        <section
          aria-label="Current query quantitative visibility metrics"
          className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <h2 className="text-body-medium font-semibold text-text-primary">
                Live Audit Quantitative Visibility Metrics
              </h2>
              <p className="text-caption-1-regular text-text-secondary">
                CiteScore (0–100), Position-Adjusted Word Count (PAWC %), and MRR for{" "}
                <span className="font-mono text-text-primary">&ldquo;{report.query}&rdquo;</span>
              </p>
            </div>
            <Chip variant="caption" color="blue">
              Scope: {report.auditScope ?? "compare"}
            </Chip>
          </div>

          {q.targetScrapeError && (
            <div
              role="status"
              className="mb-3 rounded-lg border border-status-yellow-background bg-status-yellow-background/40 px-3 py-2 text-caption-1-regular text-status-yellow-text"
            >
              <strong>Target Scrape Notice ({targetDomainLabel}):</strong>{" "}
              {q.targetScrapeError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
              <div className="truncate text-caption-1-medium text-status-blue-text">
                Target · {targetDomainLabel}
              </div>
              <div className="mt-1 font-mono text-display-4-medium text-text-primary tabular-nums">
                {q.targetCiteScore !== null ? (
                  <>
                    {q.targetCiteScore}
                    <span className="text-caption-1-regular text-text-secondary">/100</span>
                  </>
                ) : (
                  <span className="text-body-medium text-status-yellow-text">Unreachable</span>
                )}
              </div>
              <div className="mt-1 text-caption-1-regular text-status-lime-text">
                Patch target: {q.simulatedCiteScore ?? "—"}/100
              </div>
            </div>

            <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
              <div className="truncate text-caption-1-medium text-status-orange-text">
                {isCompare ? `Rival · ${rivalDomainLabel}` : `AI Winner · ${report.topAiWinnerDomain?.domain ?? "Auto"}`}
              </div>
              <div className="mt-1 font-mono text-display-4-medium text-text-primary tabular-nums">
                {isCompare && q.rivalCiteScore !== null && q.rivalCiteScore !== undefined ? (
                  <>
                    {q.rivalCiteScore}
                    <span className="text-caption-1-regular text-text-secondary">/100</span>
                  </>
                ) : q.winnerCiteScore !== null ? (
                  <>
                    {q.winnerCiteScore}
                    <span className="text-caption-1-regular text-text-secondary">/100</span>
                  </>
                ) : (
                  <span className="text-body-medium text-status-yellow-text">Unreachable</span>
                )}
              </div>
              <div className="mt-1 truncate text-caption-1-regular text-text-secondary">
                AI Winner ({report.topAiWinnerDomain?.domain ?? "—"}): {q.winnerCiteScore ?? "—"}/100
              </div>
            </div>

            <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
              <div className="text-caption-1-medium text-text-secondary">
                Answer Share (PAWC)
              </div>
              <div className="mt-1 font-mono text-display-4-medium text-text-primary tabular-nums">
                {q.targetPawcPercent}%{" "}
                <span className="text-caption-1-regular font-normal text-text-secondary">
                  vs {isCompare ? q.rivalPawcPercent : q.winnerPawcPercent}%
                </span>
              </div>
              <div className="mt-1 text-caption-1-regular text-text-secondary">
                {isCompare
                  ? `${rivalDomainLabel}: ${q.rivalPawcPercent}% · Winner: ${q.winnerPawcPercent}%`
                  : `AI Leader PAWC: ${q.winnerPawcPercent}%`}
              </div>
            </div>

            <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
              <div className="text-caption-1-medium text-text-secondary">
                Reciprocal Rank (MRR)
              </div>
              <div className="mt-1 font-mono text-display-4-medium text-text-primary tabular-nums">
                {q.targetMrr.toFixed(2)}{" "}
                <span className="text-caption-1-regular font-normal text-text-secondary">
                  vs {(isCompare ? (q.rivalMrr ?? q.winnerMrr) : q.winnerMrr).toFixed(2)}
                </span>
              </div>
              <div className="mt-1 text-caption-1-regular text-status-blue-text">
                {isCompare
                  ? `${rivalDomainLabel} MRR ${(q.rivalMrr ?? 0).toFixed(2)}`
                  : `Positive Ratio: ${Math.round(q.positiveMentionRatio * 100)}%`}
              </div>
            </div>
          </div>

          {/* Domain PAWC & MRR Breakdown */}
          <div className="mt-4">
            <Table aria-label="Domain PAWC and MRR" size="sm" selectionMode="none">
              <TableHeader>
                <TableColumn id="domain" isRowHeader>Domain</TableColumn>
                <TableColumn id="organic">Organic</TableColumn>
                <TableColumn id="aiHits">AI Hits</TableColumn>
                <TableColumn id="pawc">PAWC Share</TableColumn>
                <TableColumn id="mrr">MRR (0–1)</TableColumn>
              </TableHeader>
              <TableBody>
                {visibleMatrixRows.map((row) => {
                  const isTargetRow = row.domain === report.targetDomain;
                  const isRivalRow = row.domain === report.competitorDomain;
                  return (
                    <TableRow key={row.domain} id={row.domain}>
                      <TableCell>
                        <div className="flex items-center gap-1.5 font-mono text-text-primary">
                          <span>{row.domain}</span>
                          {isTargetRow && (
                            <Chip variant="caption" color="blue">Target</Chip>
                          )}
                          {isRivalRow && (
                            <Chip variant="caption" color="yellow">Rival</Chip>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-text-secondary">
                          {row.organicRank ? `#${row.organicRank}` : "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-text-secondary">
                          {row.aiSurfaceCount}/{activeAiSurfaceCount}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-status-blue-text">
                          {(row.pawcShare ?? 0).toFixed(1)}%
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-text-primary">
                          {(row.mrr ?? 0).toFixed(3)}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      {/* Validated Stratified Quantitative Benchmark Suite */}
      <section
        aria-label="Stratified Quantitative GEO Benchmark Corpus"
        className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-status-blue-background text-status-blue-text">
              <RiBarChartBoxLine className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-body-medium font-semibold text-text-primary">
                ZeroCite Calibrated GEO Benchmark Suite
              </h2>
              <p className="text-caption-1-regular text-text-secondary">
                Stratified across {bench?.corpusStats.pageCases ?? 24} pages (
                {bench?.corpusStats.intentsCovered ?? 5} intents ×{" "}
                {bench?.corpusStats.regionsCovered ?? 3} regions) &amp;{" "}
                {bench?.corpusStats.chatGoldCases ?? 8} gold entity cases
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiRefreshLine}
            disabled={loading}
            onClick={() => void loadBenchmark()}
          >
            {loading ? "Running..." : "Re-run Suite"}
          </Button>
        </div>

        {error && (
          <div className="mt-2 rounded-lg border border-status-rose-background bg-status-rose-background/40 p-3 text-body-regular text-status-rose-text">
            {error}
          </div>
        )}

        {bench && (
          <div className="mt-2 space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
                <div className="flex items-center justify-between text-caption-1-medium text-text-secondary">
                  <span>Parser Entity F1</span>
                  <RiCheckboxCircleLine className="h-4 w-4 text-status-lime-text" aria-hidden="true" />
                </div>
                <div className="mt-1 font-mono text-display-4-medium text-text-primary tabular-nums">
                  {bench.parserEvaluation.f1.toFixed(3)}
                </div>
                <div className="mt-1 text-caption-1-regular text-text-secondary">
                  P {bench.parserEvaluation.precision.toFixed(3)} · R{" "}
                  {bench.parserEvaluation.recall.toFixed(3)} · FP{" "}
                  {bench.parserEvaluation.falsePositives}
                </div>
              </div>

              <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
                <div className="flex items-center justify-between text-caption-1-medium text-text-secondary">
                  <span>Discrimination (AUROC)</span>
                  <RiLineChartLine className="h-4 w-4 text-status-blue-text" aria-hidden="true" />
                </div>
                <div className="mt-1 font-mono text-display-4-medium text-text-primary tabular-nums">
                  {bench.predictiveMetrics.auroc.toFixed(3)}
                </div>
                <div className="mt-1 text-caption-1-regular text-text-secondary">
                  NDCG@2 {bench.predictiveMetrics.ndcgAt2.toFixed(3)} · Sep +
                  {bench.predictiveMetrics.citeScoreSeparation}
                </div>
              </div>

              <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
                <div className="text-caption-1-medium text-text-secondary">
                  Spearman ρ (CiteScore ↔ PAWC)
                </div>
                <div className="mt-1 font-mono text-display-4-medium text-text-primary tabular-nums">
                  {bench.predictiveMetrics.spearmanRho.toFixed(3)}
                </div>
                <div className="mt-1 text-caption-1-regular text-text-secondary">
                  Brier {bench.predictiveMetrics.brierScore} · ECE{" "}
                  {bench.predictiveMetrics.ece}
                </div>
              </div>

              <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
                <div className="flex items-center justify-between text-caption-1-medium text-text-secondary">
                  <span>Counterfactual Patch Δ</span>
                  <RiSparkling2Line className="h-4 w-4 text-status-orange-text" aria-hidden="true" />
                </div>
                <div className="mt-1 font-mono text-display-4-medium text-status-lime-text tabular-nums">
                  +{bench.counterfactualUplift.meanDeltaCiteScore}
                </div>
                <div className="mt-1 text-caption-1-regular text-text-secondary">
                  95% CI [{bench.counterfactualUplift.ci95Low},{" "}
                  {bench.counterfactualUplift.ci95High}] · p=
                  {bench.counterfactualUplift.wilcoxonPValue}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
                <h3 className="text-body-medium font-semibold text-text-primary">
                  Leave-One-Signal-Out Ablation
                </h3>
                <p className="mb-2 text-caption-1-regular text-text-secondary">
                  Spearman ρ sensitivity when omitting each signal from CiteScore
                </p>
                <div className="space-y-1.5 text-caption-1-regular">
                  {bench.signalAblation.map((ab) => (
                    <div
                      key={ab.signal}
                      className="flex items-center justify-between rounded-md bg-background-primary-default px-2.5 py-1.5"
                    >
                      <span className="font-mono text-text-primary">{ab.signal}</span>
                      <span className="font-mono text-text-secondary tabular-nums">
                        AUROC {ab.ablatedAuroc.toFixed(3)} · ρ {ab.ablatedRho.toFixed(3)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
                <h3 className="text-body-medium font-semibold text-text-primary">
                  Calibration Curve &amp; Intent Breakdown
                </h3>
                <p className="mb-2 text-caption-1-regular text-text-secondary">
                  Mean AI-Cited vs Uncited CiteScore across 5 search intents
                </p>
                <div className="space-y-1.5 text-caption-1-regular">
                  {bench.intentBreakdown.map((row) => (
                    <div
                      key={row.intent}
                      className="flex items-center justify-between rounded-md bg-background-primary-default px-2.5 py-1.5"
                    >
                      <span className="font-mono text-text-primary">
                        {row.intent} ({row.cases})
                      </span>
                      <span className="font-mono tabular-nums">
                        <span className="text-status-lime-text">{row.meanCitedScore}</span>{" "}
                        <span className="text-text-secondary">vs</span>{" "}
                        <span className="text-status-rose-text">{row.meanUncitedScore}</span>{" "}
                        <span className="text-status-blue-text">(+{row.meanPatchGain})</span>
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
