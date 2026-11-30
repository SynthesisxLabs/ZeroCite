"use client";

import { AlertTriangle, ExternalLink, Sparkles } from "lucide-react";
import type { PreviewSurface } from "@/hooks/use-audit-workbench";
import type { AuditReportPayload } from "@/lib/geo/types";

interface PreviewLensProps {
  report: AuditReportPayload;
  surface: PreviewSurface;
  onChangeSurface: (surface: PreviewSurface) => void;
  onJumpToFix: () => void;
}

const FORUM_DOMAINS = new Set(["reddit.com", "quora.com"]);

function getDomainRole(
  domain: string,
  target?: string,
  rival?: string,
): "target" | "rival" | "forum" | null {
  if (target && domain === target) return "target";
  if (rival && domain === rival) return "rival";
  if (FORUM_DOMAINS.has(domain)) return "forum";
  return null;
}

function RoleBadge({ role }: { role: "target" | "rival" | "forum" | null }) {
  if (!role) return null;
  if (role === "target") {
    return (
      <span className="rounded bg-[#eef2ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#4338ca]">
        TARGET
      </span>
    );
  }
  if (role === "rival") {
    return (
      <span className="rounded bg-[#fffbeb] px-1.5 py-0.5 text-[10px] font-semibold text-[#b45309]">
        RIVAL
      </span>
    );
  }
  return (
    <span className="rounded bg-[#fff7ed] px-1.5 py-0.5 text-[10px] font-semibold text-[#c2410c]">
      FORUM HIJACKER
    </span>
  );
}

export function PreviewLens({
  report,
  surface,
  onChangeSurface,
  onJumpToFix,
}: PreviewLensProps) {
  const targetDomain = report.targetDomain;
  const competitorDomain = report.competitorDomain;
  const targetRow = report.matrix.find((m) => m.domain === targetDomain);

  const surfaces: Array<{
    id: PreviewSurface;
    label: string;
    countLabel: string;
  }> = [
    {
      id: "google",
      label: "Google Organic",
      countLabel: `${report.preview.organicResults.length}`,
    },
    {
      id: "ai_overview",
      label: "AI Overview",
      countLabel: `${report.preview.aiOverviewRefs.length}`,
    },
    {
      id: "ai_mode",
      label: "Google AI Mode",
      countLabel: `${report.preview.aiModeRefs.length}`,
    },
    {
      id: "chatgpt",
      label: "ChatGPT",
      countLabel: `${report.preview.chatGptMatches.length}`,
    },
  ];

  const surfaceHostLabel =
    surface === "chatgpt"
      ? "chatgpt.com · Web Search Response"
      : report.country === "in"
        ? "google.co.in"
        : report.country === "uk"
          ? "google.co.uk"
          : "google.com";

  return (
    <div className="space-y-4">
      {/* Sub-Switcher + Legend + Fix CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {surfaces.map((item) => {
            const active = surface === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeSurface(item.id)}
                aria-pressed={active}
                className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "border-[#18181b] bg-[#18181b] text-white"
                    : "border-[#e4e4e7] bg-white text-[#52525b] hover:text-[#18181b]"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? "text-zinc-300" : "text-[#71717a]"
                  }`}
                >
                  ({item.countLabel})
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5 text-[11px] font-medium text-[#52525b]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#4338ca]" />
              Target
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#b45309]" />
              Rival
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#c2410c]" />
              Forum
            </span>
          </div>

          <button
            type="button"
            onClick={onJumpToFix}
            className="inline-flex min-h-[34px] items-center rounded-lg border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-semibold text-[#18181b] transition hover:bg-[#f4f4f5] active:translate-y-px"
          >
            Fix Missing Signals &rarr;
          </button>
        </div>
      </div>

      {/* Restrained Surface Preview Card (No fake macOS dots) */}
      <section className="overflow-hidden rounded-xl border border-[#e4e4e7] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] bg-[#f4f4f5] px-4 py-2.5 text-xs text-[#52525b]">
          <span className="font-mono text-[11px] font-medium text-[#18181b]">
            {surfaceHostLabel}
          </span>
          <span className="truncate text-[11px]">
            Prompt: &ldquo;{report.query}&rdquo;
          </span>
        </div>

        <div className="p-5">
          {/* 1. Google Organic Preview */}
          {surface === "google" && (
            <div className="space-y-4">
              {report.preview.organicResults.length === 0 ? (
                <p className="text-xs text-[#71717a]">
                  No organic results captured for this query.
                </p>
              ) : (
                report.preview.organicResults.map((item) => {
                  const role = getDomainRole(
                    item.domain,
                    targetDomain,
                    competitorDomain,
                  );
                  return (
                    <article
                      key={`${item.rank}-${item.link}`}
                      className={`rounded-lg border p-3.5 ${
                        role === "target"
                          ? "border-indigo-200 bg-[#eef2ff]/40"
                          : role === "rival"
                            ? "border-amber-200 bg-[#fffbeb]/40"
                            : role === "forum"
                              ? "border-orange-200 bg-[#fff7ed]/40"
                              : "border-[#e4e4e7] bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#71717a] tabular-nums">
                          #{item.rank}
                        </span>
                        <span className="font-mono text-[#52525b]">
                          {item.displayedLink || item.domain}
                        </span>
                        <RoleBadge role={role} />
                      </div>
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[#4338ca] hover:underline"
                      >
                        <span>{item.title}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                      {item.snippet && (
                        <p className="mt-1 max-w-[75ch] text-xs leading-relaxed text-[#52525b]">
                          {item.snippet}
                        </p>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}

          {/* 2. AI Overview & 3. Google AI Mode Previews */}
          {(surface === "ai_overview" || surface === "ai_mode") && (
            <div className="space-y-5">
              {(() => {
                const answer =
                  surface === "ai_overview"
                    ? report.aiOverviewAnswer
                    : report.aiModeAnswer;
                const refs =
                  surface === "ai_overview"
                    ? report.preview.aiOverviewRefs
                    : report.preview.aiModeRefs;
                const targetCited =
                  surface === "ai_overview"
                    ? targetRow?.aiOverviewCited
                    : targetRow?.aiModeCited;

                return (
                  <>
                    <div className="rounded-lg border border-[#e4e4e7] bg-[#fafafa] p-4">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#18181b]">
                        <Sparkles
                          className="h-3.5 w-3.5 text-[#4f46e5]"
                          aria-hidden="true"
                        />
                        <span>
                          {surface === "ai_overview"
                            ? "Google AI Overview Response"
                            : "Google AI Mode Synthesized Response"}
                        </span>
                      </div>
                      {answer ? (
                        <div className="max-w-[75ch] whitespace-pre-wrap text-xs leading-relaxed text-[#18181b]">
                          {answer}
                        </div>
                      ) : (
                        <p className="text-xs text-[#71717a]">
                          This surface did not return an AI answer block for the
                          current query.
                        </p>
                      )}
                    </div>

                    <div>
                      <h3 className="mb-2.5 text-xs font-semibold text-[#18181b]">
                        Sources Cited ({refs.length})
                      </h3>
                      {refs.length === 0 ? (
                        <p className="text-xs text-[#71717a]">
                          No source reference cards extracted.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                          {refs.map((ref) => {
                            const role = getDomainRole(
                              ref.domain,
                              targetDomain,
                              competitorDomain,
                            );
                            return (
                              <a
                                key={`${ref.index}-${ref.link}`}
                                href={ref.link}
                                target="_blank"
                                rel="noreferrer"
                                className={`block rounded-lg border p-3 transition hover:border-zinc-300 ${
                                  role === "rival"
                                    ? "border-amber-200 bg-[#fffbeb]/50"
                                    : role === "forum"
                                      ? "border-orange-200 bg-[#fff7ed]/50"
                                      : role === "target"
                                        ? "border-indigo-200 bg-[#eef2ff]/50"
                                        : "border-[#e4e4e7] bg-white"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate font-mono text-[11px] font-medium text-[#52525b]">
                                    {ref.domain || ref.source}
                                  </span>
                                  <span className="shrink-0 font-mono text-[10px] font-semibold text-[#71717a]">
                                    Ref #{ref.index}
                                  </span>
                                </div>
                                <div className="mt-1">
                                  <RoleBadge role={role} />
                                </div>
                                <div className="mt-1.5 line-clamp-2 text-xs font-semibold text-[#18181b]">
                                  {ref.title}
                                </div>
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {targetDomain && !targetCited && (
                      <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-[#fff1f2] px-3.5 py-2.5 text-xs text-[#be123c]">
                        <AlertTriangle
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          <strong>Target Missing:</strong>{" "}
                          <code className="font-mono">{targetDomain}</code>{" "}
                          {targetRow?.organicRank
                            ? `(#${targetRow.organicRank} Organic)`
                            : ""}{" "}
                          was not cited in{" "}
                          {surface === "ai_overview"
                            ? "Google AI Overview"
                            : "Google AI Mode"}
                          .
                        </span>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* 4. ChatGPT Preview */}
          {surface === "chatgpt" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <div className="max-w-xl rounded-xl border border-[#e4e4e7] bg-[#f4f4f5] px-4 py-2.5 text-xs font-medium text-[#18181b]">
                  {report.query}
                </div>
              </div>

              <div className="rounded-xl border border-[#e4e4e7] bg-[#fafafa] p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#18181b]">
                    ChatGPT Assistant Response
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {report.preview.chatGptMatches.map((m) => (
                      <span
                        key={m.domain}
                        className="inline-flex items-center gap-1 rounded border border-[#e4e4e7] bg-white px-2 py-0.5 font-mono text-[10px] text-[#18181b]"
                      >
                        <span>{m.domain}</span>
                        <RoleBadge
                          role={getDomainRole(
                            m.domain,
                            targetDomain,
                            competitorDomain,
                          )}
                        />
                      </span>
                    ))}
                  </div>
                </div>
                {report.chatGptAnswer ? (
                  <div className="max-w-[75ch] whitespace-pre-wrap text-xs leading-relaxed text-[#18181b]">
                    {report.chatGptAnswer}
                  </div>
                ) : (
                  <p className="text-xs text-[#71717a]">
                    No ChatGPT assistant response captured.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
