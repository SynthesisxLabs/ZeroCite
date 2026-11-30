"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  MessageSquare,
  XCircle,
} from "lucide-react";
import type { PreviewSurface } from "@/hooks/use-audit-workbench";
import type { AuditReportPayload, DomainMatrixRow } from "@/lib/geo/types";
import { PassageDiffSection } from "./passage-diff-section";
import { RivalProductSection } from "./rival-product-section";

interface DiagnosisLensProps {
  report: AuditReportPayload;
  onJumpToPreview: (surface: PreviewSurface) => void;
  onJumpToPatchFix: () => void;
}

const TAG_BADGE_MAP: Record<
  DomainMatrixRow["statusTag"],
  { label: string; classes: string }
> = {
  PARADOX: {
    label: "Paradox (#1 Skipped)",
    classes: "border-rose-200 bg-[#fff1f2] text-[#be123c]",
  },
  AI_WINNER_UNDERDOG: {
    label: "AI Winning Underdog",
    classes: "border-emerald-200 bg-[#ecfdf5] text-[#047857]",
  },
  FORUM_HIJACKER: {
    label: "Forum Consensus",
    classes: "border-orange-200 bg-[#fff7ed] text-[#c2410c]",
  },
  BALANCED: {
    label: "Organic + AI Cited",
    classes: "border-indigo-200 bg-[#eef2ff] text-[#4338ca]",
  },
  ORGANIC_ONLY: {
    label: "Organic Only",
    classes: "border-[#e4e4e7] bg-[#f4f4f5] text-[#52525b]",
  },
};

export function DiagnosisLens({
  report,
  onJumpToPreview,
  onJumpToPatchFix,
}: DiagnosisLensProps) {
  const paradox = report.topParadoxDomain;
  const winner = report.topAiWinnerDomain;
  const targetScore = report.passageDiff.targetPage?.totalScore ?? 0;

  return (
    <div className="space-y-5">
      {/* Unified 4-Column Hairline Metric Bar (Zero Rainbow Cards) */}
      <section
        aria-label="Key GEO Metrics"
        className="print-break-avoid grid grid-cols-1 divide-y divide-[#e4e4e7] rounded-xl border border-[#e4e4e7] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
      >
        <div className="p-4">
          <div className="text-[11px] font-medium text-[#52525b]">
            Cross-Engine Overlap
          </div>
          <div className="mt-1 font-mono text-2xl font-semibold tracking-tight text-[#18181b] tabular-nums">
            {report.overlapPercent}%
          </div>
          <div className="mt-0.5 text-[11px] text-[#71717a]">
            Cited on &ge;2 AI surfaces
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-[#52525b]">
            Top Paradox Domain
          </div>
          <div className="mt-1 truncate font-mono text-base font-semibold text-[#18181b]">
            {paradox ? paradox.domain : "None detected"}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#be123c] tabular-nums">
            {paradox
              ? `#${paradox.organicRank ?? "—"} Org · ${paradox.aiSurfaceCount}/3 AI`
              : "Balanced citation coverage"}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-[#52525b]">
            Top AI Winner
          </div>
          <div className="mt-1 truncate font-mono text-base font-semibold text-[#18181b]">
            {winner ? winner.domain : "N/A"}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-[#047857] tabular-nums">
            {winner
              ? `${winner.organicRank ? `#${winner.organicRank} Org` : "Outside Top 10"} · ${winner.aiSurfaceCount}/3 AI`
              : "No reference extracted"}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium text-[#52525b]">
            Community &amp; PAA
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tracking-tight text-[#18181b] tabular-nums">
            {report.forums.length} Forums · {report.peopleAlsoAsk.length} PAA
          </div>
          <div className="mt-0.5 text-[11px] text-[#71717a]">
            Reddit/Quora + fan-out questions
          </div>
        </div>
      </section>

      {/* Paradox Alert Callout */}
      {paradox && paradox.aiSurfaceCount === 0 && (
        <div className="print-break-avoid flex flex-col justify-between gap-3 rounded-xl border border-[#e4e4e7] border-l-4 border-l-[#be123c] bg-white p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#be123c]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-xs font-semibold text-[#18181b] sm:text-sm">
                Citation Paradox:{" "}
                <code className="font-mono">{paradox.domain}</code> ranks #
                {paradox.organicRank ?? "?"} organically with 0 AI citations
              </h2>
              <p className="mt-0.5 text-xs text-[#52525b]">
                Lower-ranked pages like{" "}
                <strong className="text-[#18181b]">
                  {winner?.domain ?? "AI competitors"}
                </strong>{" "}
                and{" "}
                <strong className="text-[#18181b]">
                  {report.forums[0]?.source ?? "community threads"}
                </strong>{" "}
                captured Google AI Mode, AI Overview, and ChatGPT citations.
              </p>
            </div>
          </div>

          <div className="no-print flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onJumpToPreview("ai_mode")}
              className="inline-flex min-h-[34px] items-center rounded-lg border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181b] transition hover:bg-[#f4f4f5] active:translate-y-px"
            >
              Preview in SERP/AI &rarr;
            </button>
            <button
              type="button"
              onClick={onJumpToPatchFix}
              className="inline-flex min-h-[34px] items-center rounded-lg bg-[#18181b] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800 active:translate-y-px"
            >
              Jump to Fix ({targetScore}/6) &rarr;
            </button>
          </div>
        </div>
      )}

      {/* 4-Surface Attribution Divergence Matrix */}
      <section className="print-break-avoid rounded-xl border border-[#e4e4e7] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] px-5 py-3.5">
          <div>
            <h2
              id="matrix-caption"
              className="text-sm font-semibold text-[#18181b]"
            >
              4-Surface Attribution Divergence Matrix
            </h2>
            <p className="text-xs text-[#52525b]">
              Google Organic rank compared against AI Overview, AI Mode hidden
              references, and ChatGPT extraction.
            </p>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="matrix-caption"
          className="table-wrapper"
        >
          <table className="cd-table cd-table-responsive text-left text-sm">
            <caption className="visually-hidden">
              4-Surface Citation Matrix across Google Organic, AI Overview, AI
              Mode, and ChatGPT
            </caption>
            <thead>
              <tr className="border-b border-[#e4e4e7] text-[11px] font-semibold uppercase tracking-wide text-[#52525b]">
                <th scope="col" className="px-5 py-2.5">
                  Domain
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Google Organic
                </th>
                <th scope="col" className="px-4 py-2.5">
                  AI Overview
                </th>
                <th scope="col" className="px-4 py-2.5">
                  AI Mode
                </th>
                <th scope="col" className="px-4 py-2.5">
                  ChatGPT
                </th>
                <th scope="col" className="px-5 py-2.5">
                  Attribution Tag
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4e4e7]">
              {report.matrix.map((row) => {
                const badge = TAG_BADGE_MAP[row.statusTag];
                const isTarget =
                  Boolean(report.targetDomain) &&
                  row.domain === report.targetDomain;
                const isRival =
                  Boolean(report.competitorDomain) &&
                  row.domain === report.competitorDomain;
                const isForum = row.statusTag === "FORUM_HIJACKER";

                return (
                  <tr
                    key={row.domain}
                    className={
                      isTarget
                        ? "bg-[#eef2ff]/35"
                        : "hover:bg-[#fafafa]"
                    }
                  >
                    <th
                      scope="row"
                      className="px-5 py-3 font-mono text-xs font-medium text-[#18181b]"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{row.domain}</span>
                        {isTarget && (
                          <span className="rounded bg-[#eef2ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#4338ca]">
                            Target
                          </span>
                        )}
                        {isRival && (
                          <span className="rounded bg-[#fffbeb] px-1.5 py-0.5 text-[10px] font-semibold text-[#b45309]">
                            Rival
                          </span>
                        )}
                        {isForum && (
                          <span className="rounded bg-[#fff7ed] px-1.5 py-0.5 text-[10px] font-semibold text-[#c2410c]">
                            Forum
                          </span>
                        )}
                      </div>
                    </th>
                    <td
                      data-label="Google Organic"
                      className="px-4 py-3 font-mono text-xs text-[#18181b] tabular-nums"
                    >
                      {row.organicRank ? `#${row.organicRank}` : "—"}
                    </td>
                    <td data-label="AI Overview" className="px-4 py-3">
                      <SurfaceCell
                        active={row.aiOverviewCited}
                        detail={
                          row.aiOverviewCited
                            ? `Ref #${row.aiOverviewIndexes.join(", ")}`
                            : "Skipped"
                        }
                      />
                    </td>
                    <td data-label="AI Mode" className="px-4 py-3">
                      <SurfaceCell
                        active={row.aiModeCited}
                        detail={
                          row.aiModeCited
                            ? `Ref #${row.aiModeIndexes.join(", ")}`
                            : "Skipped"
                        }
                      />
                    </td>
                    <td data-label="ChatGPT" className="px-4 py-3">
                      <SurfaceCell
                        active={row.chatGptMentioned}
                        detail={
                          row.chatGptMentioned
                            ? row.chatGptMatchType === "url"
                              ? "Direct Link"
                              : "Mention"
                            : "Omitted"
                        }
                      />
                    </td>
                    <td data-label="Attribution Tag" className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Community Hijackers & Uncovered PAA Grid */}
      <div className="print-break-avoid grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-[#e4e4e7] bg-white p-5">
          <div className="flex items-center gap-2 border-b border-[#e4e4e7] pb-3">
            <MessageSquare
              className="h-4 w-4 text-[#c2410c]"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-[#18181b]">
              Community Consensus Hijackers
            </h2>
          </div>
          {report.forums.length === 0 ? (
            <p className="mt-3 text-xs text-[#71717a]">
              No forum threads surfaced inside <code>discussion_and_forums</code>.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {report.forums.map((forum) => (
                <li
                  key={forum.link}
                  className="rounded-lg border border-[#e4e4e7] bg-[#fafafa] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-[#fff7ed] px-2 py-0.5 text-[11px] font-semibold text-[#c2410c]">
                      {forum.source}
                    </span>
                    <a
                      href={forum.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#4f46e5] hover:underline"
                    >
                      <span>Thread</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-[#18181b]">
                    {forum.title}
                  </p>
                  {forum.snippet && (
                    <p className="mt-1 text-[11px] text-[#52525b]">
                      {forum.snippet}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-[#e4e4e7] bg-white p-5">
          <div className="flex items-center gap-2 border-b border-[#e4e4e7] pb-3">
            <HelpCircle
              className="h-4 w-4 text-[#4f46e5]"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-[#18181b]">
              Uncovered Fan-Out Questions (<code>peopleAlsoAsk</code>)
            </h2>
          </div>
          {report.peopleAlsoAsk.length === 0 ? (
            <p className="mt-3 text-xs text-[#71717a]">
              No People Also Ask boxes returned for this SERP.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {report.peopleAlsoAsk.map((paa) => (
                <li
                  key={paa.question}
                  className="rounded-lg border border-[#e4e4e7] bg-[#fafafa] p-3"
                >
                  <h3 className="text-xs font-semibold text-[#18181b]">
                    {paa.question}
                  </h3>
                  {paa.snippet && (
                    <p className="mt-1 text-[11px] leading-relaxed text-[#52525b]">
                      {paa.snippet}
                    </p>
                  )}
                  <div className="mt-1.5 text-[11px] font-medium text-[#4338ca]">
                    Included in Agent Prompt &amp; Schema Patch
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Rival Battle & AI Shopping */}
      <RivalProductSection report={report} />

      {/* 6-Signal Diff & 3-Way Patcher */}
      <PassageDiffSection report={report} />
    </div>
  );
}

function SurfaceCell({ active, detail }: { active: boolean; detail: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 font-mono text-xs font-medium tabular-nums ${
        active ? "text-[#047857]" : "text-[#71717a]"
      }`}
    >
      {active ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <XCircle
          className="h-3.5 w-3.5 shrink-0 text-[#be123c]/70"
          aria-hidden="true"
        />
      )}
      <span>{detail}</span>
    </span>
  );
}
