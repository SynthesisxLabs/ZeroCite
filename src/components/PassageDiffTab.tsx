"use client";

import { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Download,
  Sparkles,
  ArrowRight,
  Code2,
  FileText,
} from "lucide-react";
import type { AuditReportPayload } from "@/lib/geo/types";
import { CopyButton } from "./CopyButton";

interface PassageDiffTabProps {
  report: AuditReportPayload;
}

export function PassageDiffTab({ report }: PassageDiffTabProps) {
  const [simulateFixed, setSimulateFixed] = useState(false);

  const diff = report.passageDiff;
  const target = diff.targetPage;
  const winner = diff.winnerPage;
  const beforeScore = target?.totalScore ?? 0;
  const displayedScore = simulateFixed ? diff.simulatedAfterScore : beforeScore;

  function handleDownloadReport() {
    const slug = report.query
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48);
    const blob = new Blob([report.exportedMarkdown], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `citediff-${slug || "audit"}.md`;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Before -> After Flip Simulator Header */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 border-b border-stone-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">
              6-Signal Structural GEO Diff &amp; Before/After Flip Simulator
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Grounded in <em>arXiv:2311.09735</em> (Cite Sources, Statistics Addition, Direct-Answer Lead, Structured Tables &amp; Schema).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSimulateFixed((prev) => !prev)}
              aria-pressed={simulateFixed}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                simulateFixed
                  ? "border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-700"
                  : "border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {simulateFixed
                  ? `Simulating Patched Page (${displayedScore}/6)`
                  : `Simulate Patch (${beforeScore}/6 -> 6/6)`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-50"
            >
              <Download className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
              <span>Export Audit .md</span>
            </button>
          </div>
        </div>

        {/* Score Cards */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div
            className={`rounded-xl border p-4 transition ${
              simulateFixed
                ? "border-emerald-300 bg-emerald-50/60"
                : "border-rose-200 bg-rose-50/40"
            }`}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-600">
              {simulateFixed ? "Target Page (Simulated After Patch)" : "Target / Organic #1 (Current)"}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight text-stone-900">
                {displayedScore} / 6
              </span>
              {simulateFixed && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  +{diff.simulatedAfterScore - beforeScore} signals closed
                </span>
              )}
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-stone-600">
              {target?.url ?? "No organic target URL scraped"}
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
              AI-Cited Winner Benchmark
            </div>
            <div className="mt-1 text-3xl font-semibold tracking-tight text-stone-900">
              {winner?.totalScore ?? 0} / 6
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-stone-600">
              {winner?.url ?? "No external winner URL scraped"}
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-600">
              Scrape Credit Efficiency
            </div>
            <div className="mt-1 text-lg font-semibold text-stone-900">
              2 URLs Max ·{" "}
              {target?.scrapeMode === "dynamic_fallback" ? "5 cr fallback" : "1 cr static"}
            </div>
            <p className="mt-1 text-xs text-stone-600">
              Uses deterministic local rules (&lt;10ms) instead of expensive LLM extraction.
            </p>
          </div>
        </div>

        {/* 6-Signal Breakdown Grid */}
        {target && (
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {target.signals.map((sig, i) => {
              const winnerSig = winner?.signals[i];
              const effectivePass = simulateFixed ? true : sig.passed;
              return (
                <div
                  key={sig.id}
                  className={`rounded-xl border p-3.5 transition ${
                    effectivePass
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-rose-200 bg-rose-50/35"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-stone-900">
                      {sig.label}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        effectivePass
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {effectivePass ? (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-3 w-3" aria-hidden="true" />
                      )}
                      {effectivePass ? "1/1" : "0/1"}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs text-stone-700">
                    {simulateFixed && !sig.passed
                      ? `Patched: ${sig.recommendation}`
                      : sig.evidence}
                  </p>

                  {winnerSig && (
                    <div className="mt-2 border-t border-stone-200/70 pt-1.5 text-[11px] text-stone-500">
                      Winner: <strong>{winnerSig.passed ? "Pass" : "Miss"}</strong> —{" "}
                      {winnerSig.evidence}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Side-by-side Scraped Markdown Diff Preview */}
      {(target || winner) && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-600">
                Target Markdown Excerpt ({target?.wordCount ?? 0} words)
              </h3>
              <span className="font-mono text-[11px] text-stone-500">
                {target?.domain}
              </span>
            </div>
            <pre className="max-h-56 overflow-auto rounded-xl border border-stone-200 bg-stone-50 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-stone-800">
              {target?.excerpt || "No scraped Markdown available."}
            </pre>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                AI Winner Markdown Excerpt ({winner?.wordCount ?? 0} words)
              </h3>
              <span className="font-mono text-[11px] text-stone-500">
                {winner?.domain}
              </span>
            </div>
            <pre className="max-h-56 overflow-auto rounded-xl border border-stone-200 bg-stone-50 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-stone-800">
              {winner?.excerpt || "No scraped Markdown available."}
            </pre>
          </div>
        </section>
      )}

      {/* 1-Click Copyable Markdown & JSON-LD Patches */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-indigo-700" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-stone-900">
                Copyable Markdown Structural Patch
              </h2>
            </div>
            <CopyButton
              text={diff.markdownPatch}
              label="Copy Markdown"
              ariaLabel="Copy Markdown structural patch to clipboard"
            />
          </div>
          <pre className="max-h-80 overflow-auto rounded-xl border border-stone-200 bg-stone-50 p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-stone-800">
            {diff.markdownPatch}
          </pre>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-stone-900">
                Schema.org <code>{diff.jsonLdType}</code> JSON-LD Patch
              </h2>
            </div>
            <CopyButton
              text={diff.jsonLdPatch}
              label="Copy JSON-LD"
              ariaLabel="Copy Schema.org JSON-LD patch to clipboard"
            />
          </div>
          <p className="mb-2.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-[11px] text-stone-600">
            {diff.jsonLdNote}
          </p>
          <pre className="max-h-72 overflow-auto rounded-xl border border-stone-200 bg-stone-950 p-3.5 font-mono text-xs leading-relaxed text-stone-100">
            {diff.jsonLdPatch}
          </pre>
        </div>
      </section>
    </div>
  );
}
