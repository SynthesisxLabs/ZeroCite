"use client";

import { useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Code2,
  FileText,
  Sparkles,
  XCircle,
} from "lucide-react";
import { CopyButton } from "@/components/ui/copy-button";
import type { AuditReportPayload } from "@/lib/geo/types";

type PatchTab = "agent" | "markdown" | "jsonld";

export function PassageDiffSection({ report }: { report: AuditReportPayload }) {
  const [simulateFixed, setSimulateFixed] = useState(false);
  const [patchTab, setPatchTab] = useState<PatchTab>("agent");

  const diff = report.passageDiff;
  const target = diff.targetPage;
  const winner = diff.winnerPage;
  const beforeScore = target?.totalScore ?? 0;
  const displayedScore = simulateFixed ? diff.simulatedAfterScore : beforeScore;
  const beforeCite = target?.citeScore ?? 0;
  const afterCite = diff.simulatedAfterCiteScore ?? beforeCite;

  const activePatchText =
    patchTab === "agent"
      ? diff.agentPrompt
      : patchTab === "markdown"
        ? diff.markdownPatch
        : diff.jsonLdPatch;

  const activeCopyLabel =
    patchTab === "agent"
      ? "Copy for Cursor / Claude Code"
      : patchTab === "markdown"
        ? "Copy Markdown"
        : "Copy JSON-LD";

  return (
    <section
      id="passage-diff"
      className="print-break-avoid space-y-4 rounded-xl border border-[#e4e4e7] bg-white p-5"
    >
      {/* Header + Flip Simulator Toggle */}
      <div className="flex flex-col justify-between gap-3 border-b border-[#e4e4e7] pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-semibold text-[#18181b]">
            6-Signal Structural GEO Diff &amp; Patch Handoff
          </h2>
          <p className="mt-0.5 text-xs text-[#52525b]">
            Deterministic passage scoring (<em>arXiv:2311.09735</em>) comparing
            Organic Target vs. AI-Cited Winner.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSimulateFixed((prev) => !prev)}
          aria-pressed={simulateFixed}
          className={`no-print inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition duration-150 active:translate-y-px ${
            simulateFixed
              ? "border-emerald-200 bg-[#047857] text-white hover:bg-emerald-800"
              : "border-indigo-200 bg-[#eef2ff] text-[#4338ca] hover:bg-indigo-100"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="font-mono tabular-nums">
            {simulateFixed
              ? `Simulated (${displayedScore}/6 · ${afterCite}/100)`
              : `Simulate Patch (${beforeScore}/6 -> ${diff.simulatedAfterScore}/6 · ${afterCite}/100)`}
          </span>
        </button>
      </div>

      {/* Unified Score Comparison Strip */}
      <div className="grid grid-cols-1 divide-y divide-[#e4e4e7] rounded-lg border border-[#e4e4e7] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-3.5">
          <div className="text-[11px] font-medium text-[#52525b]">
            {simulateFixed ? "Target (Simulated)" : "Target / Organic #1"}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl font-semibold tabular-nums ${
                simulateFixed ? "text-[#047857]" : "text-[#be123c]"
              }`}
            >
              {displayedScore}/6
            </span>
            {simulateFixed && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#047857]">
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                +{diff.simulatedAfterScore - beforeScore} fixed
              </span>
            )}
          </div>
          <div className="mt-1 truncate font-mono text-[11px] text-[#71717a]">
            {target?.url ?? "No organic target URL scraped"}
          </div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] font-medium text-[#52525b]">
            AI-Cited Winner Benchmark
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#047857] tabular-nums">
            {winner?.totalScore ?? 0}/6
          </div>
          <div className="mt-1 truncate font-mono text-[11px] text-[#71717a]">
            {winner?.url ?? "No external winner URL scraped"}
          </div>
        </div>

        <div className="p-3.5">
          <div className="text-[11px] font-medium text-[#52525b]">
            Scrape Budget
          </div>
          <div className="mt-1 font-mono text-sm font-semibold text-[#18181b]">
            {target?.scrapeMode === "dynamic_fallback"
              ? "5 cr (dynamic fallback)"
              : target?.scrapeMode === "snapshot"
                ? "0 cr (snapshot)"
                : "1 cr static Markdown"}
          </div>
          <p className="mt-1 text-[11px] text-[#71717a]">
            Max 2 URLs scraped · zero LLM token cost
          </p>
        </div>
      </div>

      {/* 6-Signal Breakdown Grid */}
      {target ? (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          {target.signals.map((sig, i) => {
            const winnerSig = winner?.signals[i];
            const effectivePass = simulateFixed ? true : sig.passed;
            return (
              <div
                key={sig.id}
                className="rounded-lg border border-[#e4e4e7] bg-[#fafafa] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-[#18181b]">
                    {sig.label}
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                      effectivePass
                        ? "bg-[#ecfdf5] text-[#047857]"
                        : "bg-[#fff1f2] text-[#be123c]"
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

                <p className="mt-1.5 text-xs leading-relaxed text-[#52525b]">
                  {simulateFixed && !sig.passed
                    ? `Patched: ${sig.recommendation}`
                    : sig.evidence}
                </p>

                {winnerSig && (
                  <div className="mt-2 border-t border-[#e4e4e7] pt-1.5 text-[11px] text-[#71717a]">
                    Winner:{" "}
                    <strong
                      className={
                        winnerSig.passed ? "text-[#047857]" : "text-[#52525b]"
                      }
                    >
                      {winnerSig.passed ? "Pass" : "Miss"}
                    </strong>{" "}
                    — {winnerSig.evidence}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-[#e4e4e7] bg-[#fafafa] p-4 text-xs text-[#52525b]">
          Target URL scrape was unavailable for this audit. Ready-to-use Agent
          Prompt, Markdown, and Schema.org patches below are still generated from
          the query, SERP <code>peopleAlsoAsk</code>, and shopping offers.
        </div>
      )}

      {/* 3-Way Patcher & Agent Handoff */}
      <div className="rounded-xl border border-[#e4e4e7] bg-[#fafafa] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPatchTab("agent")}
              aria-pressed={patchTab === "agent"}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                patchTab === "agent"
                  ? "border-[#18181b] bg-[#18181b] text-white"
                  : "border-[#e4e4e7] bg-white text-[#52525b] hover:text-[#18181b]"
              }`}
            >
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Agent Prompt (Cursor / Claude Code)</span>
            </button>

            <button
              type="button"
              onClick={() => setPatchTab("markdown")}
              aria-pressed={patchTab === "markdown"}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                patchTab === "markdown"
                  ? "border-[#18181b] bg-[#18181b] text-white"
                  : "border-[#e4e4e7] bg-white text-[#52525b] hover:text-[#18181b]"
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Markdown Patch</span>
            </button>

            <button
              type="button"
              onClick={() => setPatchTab("jsonld")}
              aria-pressed={patchTab === "jsonld"}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                patchTab === "jsonld"
                  ? "border-[#18181b] bg-[#18181b] text-white"
                  : "border-[#e4e4e7] bg-white text-[#52525b] hover:text-[#18181b]"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Schema.org {diff.jsonLdType}</span>
            </button>
          </div>

          <div className="no-print">
            <CopyButton
              text={activePatchText}
              label={activeCopyLabel}
              ariaLabel={activeCopyLabel}
            />
          </div>
        </div>

        {patchTab === "jsonld" && (
          <p className="mt-2.5 text-[11px] text-[#52525b]">{diff.jsonLdNote}</p>
        )}

        <pre className="print-full-height mt-3 max-h-80 overflow-auto rounded-lg border border-[#e4e4e7] bg-[#0b0f17] p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-100">
          {activePatchText}
        </pre>
      </div>
    </section>
  );
}
