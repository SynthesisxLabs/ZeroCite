"use client";

import {
  AlertTriangle,
  Globe,
  Link2,
  Mic,
  Plus,
  Search,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import type { PreviewSurface } from "@/hooks/use-audit-workbench";
import type { AuditReportPayload } from "@/lib/geo/types";

type PreviewRefItem = AuditReportPayload["preview"]["aiOverviewRefs"][number];

interface PreviewLensProps {
  report: AuditReportPayload;
  surface: PreviewSurface;
  onChangeSurface: (surface: PreviewSurface) => void;
  onJumpToFix: () => void;
}

interface RawTextBlock {
  type?: string;
  snippet?: string;
  text?: string;
  reference_indexes?: number[];
  list?: Array<{ snippet?: string; title?: string; text?: string }>;
  items?: Array<string | { snippet?: string; title?: string; text?: string }>;
}

interface RawSitelink {
  title?: string;
  link?: string;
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
      FORUM
    </span>
  );
}

function extractTextBlocks(raw: unknown): RawTextBlock[] {
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;
  if (Array.isArray(obj.text_blocks)) {
    return obj.text_blocks as RawTextBlock[];
  }
  if (
    obj.ai_overview &&
    typeof obj.ai_overview === "object" &&
    Array.isArray((obj.ai_overview as Record<string, unknown>).text_blocks)
  ) {
    return (obj.ai_overview as Record<string, unknown>)
      .text_blocks as RawTextBlock[];
  }
  return [];
}

function extractSitelinksByRank(
  rawGoogle: unknown,
): Map<number, RawSitelink[]> {
  const map = new Map<number, RawSitelink[]>();
  if (!rawGoogle || typeof rawGoogle !== "object") return map;
  const obj = rawGoogle as Record<string, unknown>;
  const list = Array.isArray(obj.organic_results)
    ? obj.organic_results
    : Array.isArray(obj.organic_data)
      ? obj.organic_data
      : [];

  list.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const rec = item as Record<string, unknown>;
    const rank =
      typeof rec.rank === "number"
        ? rec.rank
        : typeof rec.position === "number"
          ? rec.position
          : idx + 1;
    const sitelinks = rec.sitelinks as Record<string, unknown> | undefined;
    if (!sitelinks || typeof sitelinks !== "object") return;
    const inline = Array.isArray(sitelinks.inline)
      ? (sitelinks.inline as RawSitelink[])
      : Array.isArray(sitelinks.expanded)
        ? (sitelinks.expanded as RawSitelink[])
        : [];
    if (inline.length > 0) {
      map.set(rank, inline.slice(0, 5));
    }
  });
  return map;
}

function InlineCitationPills({
  indexes,
  refs,
}: {
  indexes?: number[];
  refs: PreviewRefItem[];
}) {
  if (!indexes || indexes.length === 0 || refs.length === 0) return null;
  const matched = indexes
    .map((idx) => refs.find((r) => r.index === idx) ?? refs[idx])
    .filter((r): r is PreviewRefItem => Boolean(r));
  if (matched.length === 0) return null;

  const primary = matched[0];
  const extraCount = matched.length - 1;
  return (
    <a
      href={primary.link}
      target="_blank"
      rel="noreferrer"
      title={matched.map((m) => m.title || m.domain).join(" · ")}
      className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-[#e8f0fe] px-2 py-0.5 align-middle text-[11px] font-medium text-[#1967d2] transition hover:bg-[#d2e3fc]"
    >
      <Link2 className="h-2.5 w-2.5" aria-hidden="true" />
      <span>{primary.source || primary.domain}</span>
      {extraCount > 0 && <span>+{extraCount}</span>}
    </a>
  );
}

function renderHighlightedText(text: string): React.ReactNode {
  const parts = text.split(/(\[Highlight start\][\s\S]*?\[Highlight end\])/gi);
  if (parts.length === 1) {
    return text.replace(/\[Highlight (?:start|end)\]/gi, "");
  }
  return parts.map((part, idx) => {
    const match = part.match(/^\[Highlight start\]([\s\S]*?)\[Highlight end\]$/i);
    if (match) {
      return (
        <mark
          key={idx}
          className="rounded bg-[#d2e3fc]/70 px-1 py-0.5 text-[#1f1f1f]"
        >
          {match[1].trim()}
        </mark>
      );
    }
    return <span key={idx}>{part.replace(/\[Highlight (?:start|end)\]/gi, "")}</span>;
  });
}

function StructuredAiBlocks({
  blocks,
  fallbackText,
  refs,
}: {
  blocks: RawTextBlock[];
  fallbackText: string;
  refs: PreviewRefItem[];
}) {
  if (blocks.length === 0) {
    if (!fallbackText) {
      return (
        <p className="text-[14px] text-[#5f6368]">
          No AI response block was returned for this query.
        </p>
      );
    }
    return (
      <div className="space-y-3 text-[15px] leading-[1.6] text-[#1f1f1f]">
        {fallbackText
          .split(/\n{2,}/)
          .filter(Boolean)
          .map((para, i) => (
            <p key={i}>{renderHighlightedText(para)}</p>
          ))}
      </div>
    );
  }

  return (
    <div className="space-y-3.5 text-[15px] leading-[1.6] text-[#1f1f1f]">
      {blocks.map((block, idx) => {
        const text = block.snippet ?? block.text ?? "";
        const type = block.type ?? "paragraph";

        if (type === "heading") {
          return (
            <h3
              key={idx}
              className="pt-1 text-[16px] font-semibold tracking-tight text-[#1f1f1f]"
            >
              {renderHighlightedText(text)}
            </h3>
          );
        }

        const listItems = block.list ?? block.items ?? [];
        if (type === "list" || listItems.length > 0) {
          return (
            <ul key={idx} className="list-disc space-y-2 pl-5">
              {listItems.map((li, j) => {
                const lineText =
                  typeof li === "string"
                    ? li
                    : [li.title, li.snippet ?? li.text]
                        .filter(Boolean)
                        .join(" — ");
                return (
                  <li key={j} className="text-[14.5px] leading-[1.58]">
                    {renderHighlightedText(lineText)}
                  </li>
                );
              })}
            </ul>
          );
        }

        return (
          <p key={idx}>
            {renderHighlightedText(text)}
            <InlineCitationPills indexes={block.reference_indexes} refs={refs} />
          </p>
        );
      })}
    </div>
  );
}

function GoogleSearchHeader({
  query,
  activeTab,
  onSelectTab,
}: {
  query: string;
  activeTab: "all" | "ai_mode";
  onSelectTab: (tab: PreviewSurface) => void;
}) {
  const navItems: Array<{
    label: string;
    active: boolean;
    targetSurface?: PreviewSurface;
  }> = [
    { label: "AI Mode", active: activeTab === "ai_mode", targetSurface: "ai_mode" },
    { label: "All", active: activeTab === "all", targetSurface: "google" },
    { label: "Images", active: false },
    { label: "Shopping", active: false },
    { label: "Videos", active: false },
    { label: "News", active: false },
    { label: "Forums", active: false },
  ];

  return (
    <div className="border-b border-[#dadce0] bg-white px-5 pt-4 sm:px-8">
      <div className="flex flex-wrap items-center gap-4 sm:gap-7">
        {/* Authentic multi-color Google wordmark */}
        <div
          aria-label="Google Search Preview"
          className="text-[22px] font-semibold tracking-tight select-none"
        >
          <span className="text-[#4285f4]">G</span>
          <span className="text-[#ea4335]">o</span>
          <span className="text-[#fbbc05]">o</span>
          <span className="text-[#4285f4]">g</span>
          <span className="text-[#34a853]">l</span>
          <span className="text-[#ea4335]">e</span>
        </div>

        <div className="flex min-h-[42px] max-w-[620px] flex-1 items-center justify-between rounded-full border border-[#dfe1e5] bg-white px-4 shadow-[0_1px_6px_rgba(32,33,36,0.08)]">
          <span className="truncate text-[14px] text-[#202124]">{query}</span>
          <div className="ml-3 flex shrink-0 items-center gap-2.5 text-[#4285f4]">
            <X className="h-4 w-4 text-[#70757a]" aria-hidden="true" />
            <span className="h-5 w-px bg-[#dfe1e5]" aria-hidden="true" />
            <Search className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>
      </div>

      <nav
        aria-label="Google surface tabs"
        className="mt-3 flex items-center gap-5 overflow-x-auto text-[13px] sm:pl-[98px]"
      >
        {navItems.map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={!item.targetSurface}
            onClick={() => item.targetSurface && onSelectTab(item.targetSurface)}
            className={`shrink-0 border-b-[3px] pb-2.5 font-medium transition ${
              item.active
                ? "border-[#1a73e8] text-[#1a73e8]"
                : item.targetSurface
                  ? "border-transparent text-[#5f6368] hover:text-[#202124]"
                  : "cursor-default border-transparent text-[#70757a]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function ChatGptMarkdownBody({
  text,
  statusNote,
}: {
  text: string;
  statusNote?: string;
}) {
  if (!text) {
    return (
      <div className="rounded-xl border border-[#e5e5e5] bg-[#fafafa] p-4 text-[14px] text-[#5d5d5d]">
        <p className="font-medium text-[#0d0d0d]">
          No ChatGPT assistant response captured for this query.
        </p>
        <p className="mt-1 text-xs text-[#6b7280]">
          {statusNote ||
            "Scrapingdog /chatgpt returned an empty conversation[]. Empty responses are not cached — run again with Live Run to retry."}
        </p>
      </div>
    );
  }

  const lines = text.split("\n");
  return (
    <div className="space-y-3 text-[15px] leading-[1.68] text-[#0d0d0d]">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return null;
        if (line.startsWith("### ")) {
          return (
            <h4 key={idx} className="pt-2 text-[16px] font-semibold text-[#0d0d0d]">
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h3 key={idx} className="pt-2 text-[17px] font-semibold text-[#0d0d0d]">
              {line.slice(3)}
            </h3>
          );
        }
        if (/^[-*]\s+/.test(line)) {
          return (
            <div key={idx} className="flex gap-2.5 pl-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0d0d0d]" />
              <span>{line.replace(/^[-*]\s+/, "").replace(/\*\*/g, "")}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(line)) {
          const match = line.match(/^(\d+\.)\s+(.*)$/);
          return (
            <div key={idx} className="flex gap-2.5 pl-1">
              <span className="font-semibold text-[#0d0d0d]">
                {match?.[1]}
              </span>
              <span>{(match?.[2] ?? line).replace(/\*\*/g, "")}</span>
            </div>
          );
        }
        return <p key={idx}>{line.replace(/\*\*/g, "")}</p>;
      })}
    </div>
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

  const aiOverviewBlocks = extractTextBlocks(
    report.rawPayloads?.aiOverview ?? report.rawPayloads?.google,
  );
  const aiModeBlocks = extractTextBlocks(report.rawPayloads?.aiMode);
  const sitelinksMap = extractSitelinksByRank(report.rawPayloads?.google);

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
      countLabel:
        report.preview.aiOverviewRefs.length > 0
          ? `${report.preview.aiOverviewRefs.length} refs`
          : report.aiOverviewAnswer
            ? "Answer"
            : "0",
    },
    {
      id: "ai_mode",
      label: "Google AI Mode",
      countLabel:
        report.preview.aiModeRefs.length > 0
          ? `${report.preview.aiModeRefs.length} refs`
          : report.aiModeAnswer
            ? "Answer"
            : "0",
    },
    {
      id: "chatgpt",
      label: "ChatGPT",
      countLabel: report.chatGptAnswer
        ? `${report.preview.chatGptMatches.length} matched`
        : "0",
    },
  ];

  return (
    <div className="space-y-4">
      {/* ZeroCite Controls (Kept strictly separate from the preview chrome) */}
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

      {/* Preview Viewport */}
      <section className="overflow-hidden rounded-xl border border-[#e4e4e7] bg-white">
        {/* Clear Simulation Disclaimer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] bg-[#fafafa] px-4 py-1.5 text-[11px] text-[#71717a]">
          <span>
            Simulated Preview · Reconstructed from Scrapingdog{" "}
            <code className="font-mono text-[#52525b]">
              {surface === "google"
                ? "/google"
                : surface === "ai_overview"
                  ? "/google/ai_overview"
                  : surface === "ai_mode"
                    ? "/google/ai_mode"
                    : "/chatgpt"}
            </code>{" "}
            response
          </span>
          <span className="font-mono">
            {surface === "chatgpt"
              ? "chatgpt.com"
              : report.country === "in"
                ? "google.co.in"
                : report.country === "uk"
                  ? "google.co.uk"
                  : "google.com"}
          </span>
        </div>

        {/* 1. GOOGLE ORGANIC SERP (Borderless authentic Google layout) */}
        {surface === "google" && (
          <div className="bg-white">
            <GoogleSearchHeader
              query={report.query}
              activeTab="all"
              onSelectTab={onChangeSurface}
            />
            <div className="px-5 py-6 sm:px-8 sm:pl-[126px]">
              <div className="max-w-[652px] space-y-7">
                {report.preview.organicResults.length === 0 ? (
                  <p className="text-sm text-[#5f6368]">
                    No organic results captured for this query.
                  </p>
                ) : (
                  report.preview.organicResults.map((item) => {
                    const role = getDomainRole(
                      item.domain,
                      targetDomain,
                      competitorDomain,
                    );
                    const sitelinks = sitelinksMap.get(item.rank) ?? [];
                    return (
                      <article key={`${item.rank}-${item.link}`}>
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#dadce0] bg-[#f1f3f4] text-[11px] font-semibold text-[#3c4043]">
                            {(item.domain[0] ?? "G").toUpperCase()}
                          </span>
                          <div className="min-w-0 leading-tight">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-normal text-[#202124]">
                                {item.domain}
                              </span>
                              <RoleBadge role={role} />
                            </div>
                            <div className="truncate text-[12px] text-[#4d5156]">
                              {item.displayedLink || item.link}
                            </div>
                          </div>
                        </div>

                        <h3 className="mt-1.5">
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[20px] leading-[1.3] font-normal text-[#1a0dab] hover:underline"
                          >
                            {item.title}
                          </a>
                        </h3>

                        {item.snippet && (
                          <p className="mt-1 text-[14px] leading-[1.58] text-[#4d5156]">
                            {item.snippet}
                          </p>
                        )}

                        {sitelinks.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[#1a0dab]">
                            {sitelinks.map((sl, i) => (
                              <a
                                key={i}
                                href={sl.link ?? item.link}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:underline"
                              >
                                {sl.title}
                              </a>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. GOOGLE AI OVERVIEW (Tinted Google AI Overview block + inline citations) */}
        {surface === "ai_overview" && (
          <div className="bg-white">
            <GoogleSearchHeader
              query={report.query}
              activeTab="all"
              onSelectTab={onChangeSurface}
            />
            <div className="border-b border-[#e8eaed] bg-[#f8f9ff] px-5 py-6 sm:px-8 sm:pl-[126px]">
              <div className="grid max-w-[960px] grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <div className="mb-3 flex items-center gap-2 text-[14px] font-medium text-[#1f1f1f]">
                    <Sparkles
                      className="h-4 w-4 text-[#1a73e8]"
                      aria-hidden="true"
                    />
                    <span>AI Overview</span>
                    <Volume2
                      className="ml-1 h-4 w-4 text-[#5f6368]"
                      aria-hidden="true"
                    />
                  </div>
                  <StructuredAiBlocks
                    blocks={aiOverviewBlocks}
                    fallbackText={report.aiOverviewAnswer}
                    refs={report.preview.aiOverviewRefs}
                  />
                </div>

                <aside className="space-y-2.5 lg:col-span-4">
                  <div className="text-[12px] font-medium text-[#5f6368]">
                    Cited Sources ({report.preview.aiOverviewRefs.length})
                  </div>
                  {report.preview.aiOverviewRefs.map((ref) => {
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
                        className="block rounded-xl border border-[#dadce0] bg-white p-3 transition hover:bg-[#f8f9fa]"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#5f6368]">
                          <span className="truncate font-medium">
                            {ref.source || ref.domain}
                          </span>
                          <RoleBadge role={role} />
                        </div>
                        <div className="mt-1 line-clamp-2 text-[13px] font-medium text-[#1f1f1f]">
                          {ref.title}
                        </div>
                      </a>
                    );
                  })}
                </aside>
              </div>

              {targetDomain && !targetRow?.aiOverviewCited && (
                <div className="mt-5 flex max-w-[960px] items-center gap-2 rounded-lg border border-rose-200 bg-[#fff1f2] px-3.5 py-2 text-xs text-[#be123c]">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    <strong>Target Omitted:</strong>{" "}
                    <code className="font-mono">{targetDomain}</code> was not
                    cited in this AI Overview.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. GOOGLE AI MODE (2-Column AI Mode Split + Cited Sources Rail) */}
        {surface === "ai_mode" && (
          <div className="bg-white">
            <GoogleSearchHeader
              query={report.query}
              activeTab="ai_mode"
              onSelectTab={onChangeSurface}
            />
            <div className="px-5 py-6 sm:px-8 sm:pl-[126px]">
              <div className="grid max-w-[960px] grid-cols-1 gap-8 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-8">
                  <h2 className="text-[20px] font-medium text-[#1f1f1f]">
                    {report.query}
                  </h2>
                  <StructuredAiBlocks
                    blocks={aiModeBlocks}
                    fallbackText={report.aiModeAnswer}
                    refs={report.preview.aiModeRefs}
                  />
                  {targetDomain && !targetRow?.aiModeCited && (
                    <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-[#fff1f2] px-3.5 py-2 text-xs text-[#be123c]">
                      <AlertTriangle
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Target Omitted:</strong>{" "}
                        <code className="font-mono">{targetDomain}</code> was not
                        cited in Google AI Mode.
                      </span>
                    </div>
                  )}
                </div>

                <aside className="space-y-2.5 lg:col-span-4">
                  <div className="text-[12px] font-medium text-[#5f6368]">
                    AI Mode References ({report.preview.aiModeRefs.length})
                  </div>
                  {report.preview.aiModeRefs.length === 0 ? (
                    <p className="text-xs text-[#70757a]">
                      No hidden references extracted.
                    </p>
                  ) : (
                    report.preview.aiModeRefs.map((ref) => {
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
                          className="block rounded-xl border border-[#dadce0] bg-[#f8f9fa] p-3 transition hover:bg-white"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#5f6368]">
                            <span className="truncate font-medium">
                              {ref.domain || ref.source}
                            </span>
                            <RoleBadge role={role} />
                          </div>
                          <div className="mt-1 line-clamp-2 text-[13px] font-medium text-[#1f1f1f]">
                            {ref.title}
                          </div>
                        </a>
                      );
                    })
                  )}
                </aside>
              </div>
            </div>
          </div>
        )}

        {/* 4. CHATGPT (Centered Conversation Layout — No Search Chrome, Unboxed Assistant) */}
        {surface === "chatgpt" && (
          <div className="bg-white">
            {/* Minimal ChatGPT Top Header */}
            <div className="flex items-center justify-between border-b border-[#ececec] px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-semibold text-[#0d0d0d]">
                  ChatGPT
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#f4f4f4] px-2 py-0.5 text-[11px] font-medium text-[#5d5d5d]">
                  <Globe className="h-3 w-3" aria-hidden="true" />
                  <span>Web search</span>
                </span>
              </div>
            </div>

            <div className="mx-auto max-w-[768px] space-y-6 px-5 py-7">
              {/* Right-aligned User Bubble */}
              <div className="flex justify-end">
                <div className="max-w-[75%] rounded-3xl bg-[#f4f4f4] px-5 py-3 text-[15px] leading-[1.5] text-[#0d0d0d]">
                  {report.query}
                </div>
              </div>

              {/* Unboxed Assistant Response */}
              <div className="space-y-4">
                <ChatGptMarkdownBody
                  text={report.chatGptAnswer}
                  statusNote={
                    report.surfacesMeta.find((s) => s.surface === "chatgpt")
                      ?.note
                  }
                />

                {/* Bottom Sources Pill */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e5e5] bg-[#fafafa] px-3 py-1 text-xs font-medium text-[#0d0d0d]">
                    <Globe className="h-3.5 w-3.5 text-[#5d5d5d]" aria-hidden="true" />
                    <span>
                      Sources ({report.preview.chatGptMatches.length})
                    </span>
                  </span>

                  {report.preview.chatGptMatches.map((m) => (
                    <span
                      key={m.domain}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e5e5] bg-white px-2.5 py-1 text-xs text-[#0d0d0d]"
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

              {/* Muted Read-only ChatGPT Composer */}
              <div className="pt-2">
                <div className="flex items-center justify-between rounded-3xl border border-[#e5e5e5] bg-white px-4 py-2.5 text-sm text-[#8e8ea0] shadow-[0_2px_6px_rgba(0,0,0,0.03)]">
                  <div className="flex items-center gap-2.5">
                    <Plus className="h-4 w-4 text-[#0d0d0d]" aria-hidden="true" />
                    <span>Ask anything</span>
                  </div>
                  <Mic className="h-4 w-4 text-[#0d0d0d]" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
