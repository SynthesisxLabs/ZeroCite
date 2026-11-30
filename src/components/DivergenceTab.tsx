"use client";

import { AlertTriangle, ExternalLink, MessageSquare, HelpCircle, CheckCircle2, XCircle } from "lucide-react";
import type { AuditReportPayload, DomainMatrixRow } from "@/lib/geo/types";

interface DivergenceTabProps {
  report: AuditReportPayload;
  onJumpToDiff: () => void;
}

const TAG_BADGE_MAP: Record<
  DomainMatrixRow["statusTag"],
  { label: string; classes: string }
> = {
  PARADOX: {
    label: "Paradox (#1 Skipped)",
    classes: "border-rose-200 bg-rose-50 text-rose-800",
  },
  AI_WINNER_UNDERDOG: {
    label: "AI Winning Underdog",
    classes: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  FORUM_HIJACKER: {
    label: "Forum Consensus",
    classes: "border-amber-200 bg-amber-50 text-amber-800",
  },
  BALANCED: {
    label: "Organic + AI Cited",
    classes: "border-indigo-200 bg-indigo-50 text-indigo-800",
  },
  ORGANIC_ONLY: {
    label: "Organic Only",
    classes: "border-stone-200 bg-stone-100 text-stone-700",
  },
};

export function DivergenceTab({ report, onJumpToDiff }: DivergenceTabProps) {
  const paradox = report.topParadoxDomain;
  const winner = report.topAiWinnerDomain;

  return (
    <div className="space-y-6">
      {/* KPI Overview Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-stone-500">
            Cross-Engine AI Overlap
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-stone-900">
              {report.overlapPercent}%
            </span>
            <span className="text-xs text-stone-500">cited on &ge;2 AI surfaces</span>
          </div>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-2xs">
          <div className="text-xs font-medium text-rose-700">
            Top Paradox Domain
          </div>
          <div className="mt-1 truncate text-lg font-semibold text-stone-900">
            {paradox ? paradox.domain : "None detected"}
          </div>
          <div className="mt-0.5 text-xs text-rose-700">
            {paradox
              ? `Organic #${paradox.organicRank ?? "—"} · ${paradox.aiSurfaceCount}/3 AI engines`
              : "Target owns balanced citations"}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-2xs">
          <div className="text-xs font-medium text-emerald-700">
            Top AI Winner Benchmark
          </div>
          <div className="mt-1 truncate text-lg font-semibold text-stone-900">
            {winner ? winner.domain : "N/A"}
          </div>
          <div className="mt-0.5 text-xs text-emerald-700">
            {winner
              ? `Organic ${winner.organicRank ? `#${winner.organicRank}` : "Outside Top 10"} · ${winner.aiSurfaceCount}/3 AI engines`
              : "No external reference extracted"}
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-2xs">
          <div className="text-xs font-medium text-amber-800">
            Community Hijackers &amp; PAA
          </div>
          <div className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
            {report.forums.length} forums · {report.peopleAlsoAsk.length} PAA
          </div>
          <div className="mt-0.5 text-xs text-amber-800">
            Reddit/Quora discussions + fan-out questions
          </div>
        </div>
      </div>

      {/* Paradox Alert Callout */}
      {paradox && paradox.aiSurfaceCount === 0 && (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50/70 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                Citation Paradox Confirmed: <code>{paradox.domain}</code> ranks #
                {paradox.organicRank ?? "?"} organically with 0 AI citations
              </h2>
              <p className="mt-0.5 text-xs text-stone-700">
                While ranking on Google&apos;s top blue links, lower-ranked pages like{" "}
                <strong>{winner?.domain ?? "AI competitors"}</strong> and{" "}
                <strong>{report.forums[0]?.source ?? "community threads"}</strong>{" "}
                captured Google AI Mode, AI Overview, and ChatGPT recommendations.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onJumpToDiff}
            className="shrink-0 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-stone-800"
          >
            Inspect Passage Diff &rarr;
          </button>
        </div>
      )}

      {/* 4-Surface Divergence Matrix (Accessible Responsive Table) */}
      <section className="rounded-2xl border border-stone-200 bg-white shadow-2xs">
        <div className="border-b border-stone-200 px-5 py-3.5">
          <h2 id="matrix-caption" className="text-sm font-semibold text-stone-900">
            4-Surface Attribution Divergence Matrix
          </h2>
          <p className="text-xs text-stone-500">
            Comparing Google Organic rank directly against Google AI Overview, AI Mode hidden references, and ChatGPT response extraction.
          </p>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="matrix-caption"
          className="table-wrapper"
        >
          <table className="cd-table cd-table-responsive text-left text-sm">
            <caption className="visually-hidden">
              4-Surface Citation Matrix across Google Organic, AI Overview, AI Mode, and ChatGPT
            </caption>
            <thead>
              <tr className="border-b border-stone-200 text-xs font-semibold uppercase tracking-wide text-stone-600">
                <th scope="col" className="px-5 py-3">Domain</th>
                <th scope="col" className="px-4 py-3">Google Organic</th>
                <th scope="col" className="px-4 py-3">AI Overview</th>
                <th scope="col" className="px-4 py-3">AI Mode</th>
                <th scope="col" className="px-4 py-3">ChatGPT</th>
                <th scope="col" className="px-5 py-3">Attribution Tag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {report.matrix.map((row) => {
                const badge = TAG_BADGE_MAP[row.statusTag];
                const isTarget =
                  report.targetDomain && row.domain === report.targetDomain;
                return (
                  <tr
                    key={row.domain}
                    className={
                      isTarget ? "bg-indigo-50/35" : "hover:bg-stone-50/70"
                    }
                  >
                    <th scope="row" className="px-5 py-3 font-medium text-stone-900">
                      <div className="flex items-center gap-2">
                        <span>{row.domain}</span>
                        {isTarget && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-800">
                            Target
                          </span>
                        )}
                      </div>
                    </th>
                    <td data-label="Google Organic" className="px-4 py-3 font-mono text-xs text-stone-700">
                      {row.organicRank ? `#${row.organicRank}` : "—"}
                    </td>
                    <td data-label="AI Overview" className="px-4 py-3">
                      <SurfaceBooleanCell
                        active={row.aiOverviewCited}
                        detail={
                          row.aiOverviewCited
                            ? `Ref #${row.aiOverviewIndexes.join(", ")}`
                            : "Skipped"
                        }
                      />
                    </td>
                    <td data-label="AI Mode" className="px-4 py-3">
                      <SurfaceBooleanCell
                        active={row.aiModeCited}
                        detail={
                          row.aiModeCited
                            ? `Ref #${row.aiModeIndexes.join(", ")}`
                            : "Skipped"
                        }
                      />
                    </td>
                    <td data-label="ChatGPT" className="px-4 py-3">
                      <SurfaceBooleanCell
                        active={row.chatGptMentioned}
                        detail={
                          row.chatGptMentioned
                            ? row.chatGptMatchType === "url"
                              ? "Direct Link"
                              : "Brand Mention"
                            : "Omitted"
                        }
                      />
                    </td>
                    <td data-label="Attribution Tag" className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.classes}`}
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

      {/* Community Hijackers & People Also Ask Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-stone-900">
              Community Consensus Hijackers (<code>discussion_and_forums</code>)
            </h2>
          </div>
          {report.forums.length === 0 ? (
            <p className="mt-3 text-xs text-stone-500">
              No forum threads surfaced inside <code>discussion_and_forums</code> for this prompt.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {report.forums.map((forum) => (
                <li
                  key={forum.link}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                      {forum.source}
                    </span>
                    <a
                      href={forum.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline"
                    >
                      <span>Open thread</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-stone-900">
                    {forum.title}
                  </p>
                  {forum.snippet && (
                    <p className="mt-1 text-xs text-stone-600">{forum.snippet}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-indigo-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-stone-900">
              Uncovered Fan-Out Questions (<code>peopleAlsoAsk</code>)
            </h2>
          </div>
          {report.peopleAlsoAsk.length === 0 ? (
            <p className="mt-3 text-xs text-stone-500">
              No People Also Ask boxes returned for this SERP.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {report.peopleAlsoAsk.map((paa) => (
                <li
                  key={paa.question}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                >
                  <h3 className="text-sm font-medium text-stone-900">
                    {paa.question}
                  </h3>
                  {paa.snippet && (
                    <p className="mt-1 text-xs text-stone-600">{paa.snippet}</p>
                  )}
                  <div className="mt-1.5 text-[11px] font-medium text-indigo-700">
                    Auto-included in Passage Diff Patch &amp; Schema
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function SurfaceBooleanCell({
  active,
  detail,
}: {
  active: boolean;
  detail: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
        active ? "text-emerald-700" : "text-stone-400"
      }`}
    >
      {active ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{detail}</span>
    </span>
  );
}
