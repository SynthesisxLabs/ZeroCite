"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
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
  onRetryAudit?: () => void;
}

interface RawCitationLink {
  anchor?: string;
  title?: string;
  snippet?: string;
  favicon?: string;
  link?: string;
  source?: string;
}

interface RawListItem {
  type?: string;
  snippet?: string;
  title?: string;
  text?: string;
  links?: RawCitationLink[];
  items?: RawListItem[];
}

interface RawTextBlock {
  type?: string;
  snippet?: string;
  text?: string;
  reference_indexes?: number[];
  links?: RawCitationLink[];
  citation_links?: RawCitationLink[];
  list?: RawListItem[];
  items?: Array<string | RawListItem>;
}

interface RawSitelink {
  title?: string;
  link?: string;
}

interface RawInlineImage {
  image?: string;
  thumbnail?: string;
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

function extractInlineImages(raw: unknown): RawInlineImage[] {
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.inline_images)) return [];
  return (obj.inline_images as RawInlineImage[])
    .filter((img) => Boolean(img.image || img.thumbnail))
    .slice(0, 4);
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

function hostnameFromUrl(url?: string): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function stripGluedTrailingDomain(
  text: string,
  citations: RawCitationLink[],
): string {
  let cleaned = text.trim();
  for (const c of citations) {
    const src = (c.source ?? "").trim();
    if (src && cleaned.endsWith(src)) {
      cleaned = cleaned.slice(0, cleaned.length - src.length).trimEnd();
    }
  }
  return cleaned;
}

function resolveBlockCitations(
  block: RawTextBlock,
  refs: PreviewRefItem[],
): RawCitationLink[] {
  if (Array.isArray(block.citation_links) && block.citation_links.length > 0) {
    return block.citation_links;
  }
  if (Array.isArray(block.reference_indexes) && block.reference_indexes.length > 0) {
    const matched = block.reference_indexes
      .map((idx) => refs.find((r) => r.index === idx) ?? refs[idx])
      .filter((r): r is PreviewRefItem => Boolean(r));
    if (matched.length > 0) {
      return matched.map((r) => ({
        title: r.title,
        link: r.link,
        source: r.source || r.domain,
      }));
    }
  }
  if (Array.isArray(block.links) && block.links.length > 0) {
    return block.links
      .filter((l) => Boolean(l.link))
      .map((l) => ({
        title: l.title || l.anchor || hostnameFromUrl(l.link),
        link: l.link,
        source: l.source || hostnameFromUrl(l.link),
      }));
  }
  return [];
}

function InlineCitationPill({ citations }: { citations: RawCitationLink[] }) {
  if (citations.length === 0) return null;
  const primary = citations[0];
  const label = primary.source || hostnameFromUrl(primary.link) || "Source";
  const extraCount = citations.length - 1;

  return (
    <a
      href={primary.link}
      target="_blank"
      rel="noreferrer"
      title={citations
        .map((c) => c.title || c.source || hostnameFromUrl(c.link))
        .join(" · ")}
      className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-[#e8f0fe] px-2 py-0.5 align-middle text-[11px] font-medium text-[#1f1f1f] transition hover:bg-[#d2e3fc]"
    >
      <Link2 className="h-2.5 w-2.5 text-[#1967d2]" aria-hidden="true" />
      <span>{label}</span>
      {extraCount > 0 && <span className="text-[#5f6368]">+{extraCount}</span>}
    </a>
  );
}

function renderHighlightedText(text: string): React.ReactNode {
  const parts = text.split(/(\[Highlight start\][\s\S]*?\[Highlight end\])/gi);
  if (parts.length === 1) {
    return text.replace(/\[Highlight (?:start|end)\]/gi, "");
  }
  return parts.map((part, idx) => {
    const match = part.match(
      /^\[Highlight start\]([\s\S]*?)\[Highlight end\]$/i,
    );
    if (match) {
      return (
        <mark
          key={idx}
          className="rounded-sm bg-[#d2e3fc] px-1 py-0.5 text-[#1f1f1f]"
        >
          {match[1].trim()}
        </mark>
      );
    }
    return (
      <span key={idx}>{part.replace(/\[Highlight (?:start|end)\]/gi, "")}</span>
    );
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
        const rawText = block.snippet ?? block.text ?? "";
        const type = block.type ?? "paragraph";
        const citations = resolveBlockCitations(block, refs);

        if (type === "heading") {
          return (
            <h3
              key={idx}
              className="pt-2 text-[18px] font-medium tracking-tight text-[#1f1f1f]"
            >
              {renderHighlightedText(rawText)}
            </h3>
          );
        }

        const listItems = block.list ?? block.items ?? [];
        if (type === "list" || listItems.length > 0) {
          return (
            <ul key={idx} className="list-disc space-y-2.5 pl-5">
              {listItems.map((li, j) => {
                if (typeof li === "string") {
                  return (
                    <li key={j} className="text-[14.5px] leading-[1.58]">
                      {renderHighlightedText(li)}
                    </li>
                  );
                }
                const lineText = [li.title, li.snippet ?? li.text]
                  .filter(Boolean)
                  .join(" — ");
                const liLinks: RawCitationLink[] = (li.links ?? [])
                  .filter((l) => Boolean(l.link))
                  .map((l) => ({
                    title: l.title || hostnameFromUrl(l.link),
                    link: l.link,
                    source: l.source || hostnameFromUrl(l.link),
                  }));
                const subItems = li.items ?? [];

                return (
                  <li key={j} className="text-[14.5px] leading-[1.58]">
                    <span>{renderHighlightedText(lineText)}</span>
                    <InlineCitationPill citations={liLinks} />
                    {subItems.length > 0 && (
                      <ul className="mt-1.5 list-circle space-y-1 pl-5 text-[13.5px] text-[#3c4043]">
                        {subItems.map((sub, k) => (
                          <li key={k}>
                            {renderHighlightedText(
                              sub.snippet ?? sub.text ?? sub.title ?? "",
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          );
        }

        const cleanText = stripGluedTrailingDomain(rawText, citations);
        return (
          <p key={idx}>
            {renderHighlightedText(cleanText)}
            <InlineCitationPill citations={citations} />
          </p>
        );
      })}
    </div>
  );
}

function SourceCardsRail({
  refs,
  targetDomain,
  competitorDomain,
}: {
  refs: PreviewRefItem[];
  targetDomain?: string;
  competitorDomain?: string;
}) {
  const [expanded, setExpanded] = useState(false);

  if (refs.length === 0) {
    return (
      <div className="rounded-2xl border border-[#dadce0] bg-white p-4 text-xs text-[#5f6368]">
        No source cards extracted for this surface.
      </div>
    );
  }

  const visibleRefs = expanded ? refs : refs.slice(0, 3);

  return (
    <div className="rounded-2xl border border-[#dadce0] bg-white p-3">
      <div className="divide-y divide-[#eef0f3]">
        {visibleRefs.map((ref) => {
          const role = getDomainRole(ref.domain, targetDomain, competitorDomain);
          return (
            <a
              key={`${ref.index}-${ref.link}`}
              href={ref.link}
              target="_blank"
              rel="noreferrer"
              className="block py-3 first:pt-1 last:pb-1 hover:opacity-85"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f1f3f4] text-[10px] font-semibold text-[#3c4043]">
                    {(ref.domain[0] ?? "S").toUpperCase()}
                  </span>
                  <span className="truncate text-[12px] font-medium text-[#202124]">
                    {ref.source || ref.domain}
                  </span>
                </div>
                <RoleBadge role={role} />
              </div>

              <div className="mt-1.5 line-clamp-2 text-[14px] leading-snug font-medium text-[#1f1f1f]">
                {ref.title}
              </div>

              {ref.snippet && (
                <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[#5f6368]">
                  {ref.snippet}
                </p>
              )}
            </a>
          );
        })}
      </div>

      {refs.length > 3 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 flex w-full items-center justify-center gap-1 rounded-full bg-[#f1f3f4] py-2 text-xs font-medium text-[#1f1f1f] transition hover:bg-[#e8eaed]"
        >
          <span>{expanded ? "Show fewer" : `Show all (${refs.length})`}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}

function GoogleAllHeader({
  query,
  onSelectAiMode,
}: {
  query: string;
  onSelectAiMode: () => void;
}) {
  return (
    <div className="border-b border-[#dadce0] bg-white px-4 pt-4 sm:px-8">
      <div className="flex flex-wrap items-center gap-4 sm:gap-7">
        <div
          aria-label="Google Search"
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
            <Mic className="h-4 w-4" aria-hidden="true" />
            <Search className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>
      </div>

      <nav
        aria-label="Google All tabs"
        className="mt-3 flex items-center gap-5 overflow-x-auto text-[13px] sm:pl-[98px]"
      >
        <button
          type="button"
          onClick={onSelectAiMode}
          className="shrink-0 border-b-[3px] border-transparent pb-2.5 font-medium text-[#5f6368] hover:text-[#202124]"
        >
          AI Mode
        </button>
        <span className="shrink-0 border-b-[3px] border-[#1a73e8] pb-2.5 font-medium text-[#1a73e8]">
          All
        </span>
        <span className="shrink-0 pb-2.5 text-[#5f6368]">Videos</span>
        <span className="shrink-0 pb-2.5 text-[#5f6368]">Images</span>
        <span className="shrink-0 pb-2.5 text-[#5f6368]">Forums</span>
        <span className="shrink-0 pb-2.5 text-[#5f6368]">Shopping</span>
        <span className="shrink-0 pb-2.5 text-[#5f6368]">Tools</span>
      </nav>
    </div>
  );
}

function GoogleAiModeHeader({
  query,
  onSelectAll,
}: {
  query: string;
  onSelectAll: () => void;
}) {
  return (
    <div className="border-b border-[#dadce0] bg-white px-4 pt-3 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Google AI Mode tabs"
          className="flex items-center gap-5 overflow-x-auto text-[13px]"
        >
          <span className="shrink-0 border-b-[3px] border-[#1f1f1f] pb-2.5 font-semibold text-[#1f1f1f]">
            AI Mode
          </span>
          <button
            type="button"
            onClick={onSelectAll}
            className="shrink-0 border-b-[3px] border-transparent pb-2.5 font-medium text-[#5f6368] hover:text-[#202124]"
          >
            All
          </button>
          <span className="shrink-0 pb-2.5 text-[#5f6368]">Videos</span>
          <span className="shrink-0 pb-2.5 text-[#5f6368]">Images</span>
          <span className="shrink-0 pb-2.5 text-[#5f6368]">Forums</span>
        </nav>

        <div className="mb-2 max-w-full truncate rounded-2xl bg-[#f1f3f4] px-3.5 py-1.5 text-[13px] font-medium text-[#202124]">
          {query}
        </div>
      </div>
    </div>
  );
}

function ChatGptMarkdownBody({
  text,
  statusNote,
  aiModeRefCount,
  onViewAiMode,
  onRetryAudit,
}: {
  text: string;
  statusNote?: string;
  aiModeRefCount?: number;
  onViewAiMode?: () => void;
  onRetryAudit?: () => void;
}) {
  if (!text) {
    return (
      <div className="space-y-3 rounded-xl border border-[#e5e5e5] bg-[#fafafa] p-4 text-[14px] text-[#5d5d5d]">
        <div>
          <p className="font-semibold text-[#0d0d0d]">
            ChatGPT web session blocked by upstream OpenAI guest wall
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#52525b]">
            {statusNote ||
              "Scrapingdog /chatgpt opens an anonymous guest session on chatgpt.com, which frequently shows 'Web search — Log in to use' or 'Sign in to continue' and returns empty conversation[]. Empty replies cost 0 audit credits and are never cached."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {onRetryAudit && (
            <button
              type="button"
              onClick={onRetryAudit}
              className="rounded-lg bg-[#0d0d0d] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#262626]"
            >
              Retry ChatGPT (Live Run)
            </button>
          )}
          {onViewAiMode && (
            <button
              type="button"
              onClick={onViewAiMode}
              className="rounded-lg border border-[#d4d4d8] bg-white px-3 py-1.5 text-xs font-medium text-[#18181b] transition hover:bg-[#f4f4f5]"
            >
              View Google AI Mode ({aiModeRefCount ?? 0} citations) &rarr;
            </button>
          )}
        </div>
        <p className="text-[11px] text-[#71717a]">
          Tip: Add <code className="font-mono text-[#18181b]">OPENAI_API_KEY</code> to{" "}
          <code className="font-mono text-[#18181b]">.env.local</code> to enable automatic 2s official OpenAI web-search fallback whenever Scrapingdog hits a guest login wall.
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
            <h4
              key={idx}
              className="pt-2 text-[16px] font-semibold text-[#0d0d0d]"
            >
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h3
              key={idx}
              className="pt-2 text-[17px] font-semibold text-[#0d0d0d]"
            >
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
  onRetryAudit,
}: PreviewLensProps) {
  const preview = report.preview ?? {
    organicResults: [],
    aiOverviewRefs: [],
    aiModeRefs: [],
    chatGptMatches: [],
  };
  const targetDomain = report.targetDomain;
  const competitorDomain = report.competitorDomain;
  const targetRow = report.matrix.find((m) => m.domain === targetDomain);

  const aiOverviewBlocks = extractTextBlocks(
    report.rawPayloads?.aiOverview ?? report.rawPayloads?.google,
  );
  const hasInlineAiOverview =
    Boolean(report.aiOverviewAnswer) ||
    preview.aiOverviewRefs.length > 0 ||
    aiOverviewBlocks.length > 0;

  const aiModeBlocks = extractTextBlocks(report.rawPayloads?.aiMode);
  const aiModeImages = extractInlineImages(report.rawPayloads?.aiMode);
  const sitelinksMap = extractSitelinksByRank(report.rawPayloads?.google);

  const surfaces: Array<{
    id: PreviewSurface;
    label: string;
    countLabel: string;
  }> = [
    {
      id: "google",
      label: "Google All",
      countLabel: hasInlineAiOverview
        ? `${preview.organicResults.length} + AI Overview`
        : `${preview.organicResults.length}`,
    },
    {
      id: "ai_mode",
      label: "Google AI Mode",
      countLabel:
        preview.aiModeRefs.length > 0
          ? `${preview.aiModeRefs.length} refs`
          : report.aiModeAnswer
            ? "Answer"
            : "0",
    },
    {
      id: "chatgpt",
      label: "ChatGPT",
      countLabel: report.chatGptAnswer
        ? `${preview.chatGptMatches.length} matched`
        : "Unavailable",
    },
  ];

  return (
    <div className="space-y-4">
      {/* ZeroCite Controls (Dark Tessera controls, kept separate from light preview viewport) */}
      <div className="tessera-lenses flex flex-wrap items-center justify-between gap-3">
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

      {/* Preview Viewport (always authentic light mode for Google / ChatGPT) */}
      <section className="overflow-hidden rounded-xl border border-[#e4e4e7] bg-white text-[#18181b]">
        {/* Simulation Disclaimer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] bg-[#fafafa] px-4 py-1.5 text-[11px] text-[#71717a]">
          <span>
            Simulated Preview · Reconstructed from Scrapingdog{" "}
            <code className="font-mono text-[#52525b]">
              {surface === "google"
                ? hasInlineAiOverview
                  ? "/google + /google/ai_overview"
                  : "/google"
                : surface === "ai_mode"
                  ? "/google/ai_mode"
                  : "/chatgpt"}
            </code>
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

        {/* 1. GOOGLE ALL TAB (Inline AI Overview when present + Organic Results below) */}
        {surface === "google" && (
          <div className="bg-white">
            <GoogleAllHeader
              query={report.query}
              onSelectAiMode={() => onChangeSurface("ai_mode")}
            />

            {/* Inline AI Overview Band */}
            {hasInlineAiOverview && (
              <div
                id="inline-ai-overview"
                className="border-b border-[#e8eaed] bg-[#f8f9ff]/60 px-4 py-6 sm:px-8 sm:pl-[126px]"
              >
                <div className="grid max-w-[1040px] grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-7">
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
                      refs={preview.aiOverviewRefs}
                    />
                  </div>

                  <aside className="lg:col-span-5">
                    <SourceCardsRail
                      refs={preview.aiOverviewRefs}
                      targetDomain={targetDomain}
                      competitorDomain={competitorDomain}
                    />
                  </aside>
                </div>

                {targetDomain && !targetRow?.aiOverviewCited && (
                  <div className="mt-4 inline-flex max-w-full flex-wrap items-center gap-3 rounded-lg bg-[#be123c] px-3.5 py-2 text-xs text-white">
                    <div className="flex items-center gap-2">
                      <AlertTriangle
                        className="h-3.5 w-3.5 shrink-0 text-white"
                        aria-hidden="true"
                      />
                      <span>
                        <code className="font-mono font-semibold text-white">
                          {targetDomain}
                        </code>{" "}
                        not cited in AI Overview
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onJumpToFix}
                      className="shrink-0 rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-[#be123c] transition hover:bg-rose-50 active:translate-y-px"
                    >
                      Fix &rarr;
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Organic SERP List */}
            <div className="px-4 py-6 sm:px-8 sm:pl-[126px]">
              <div className="max-w-[652px] space-y-7">
                {preview.organicResults.length === 0 ? (
                  <p className="text-sm text-[#5f6368]">
                    No organic results captured for this query.
                  </p>
                ) : (
                  preview.organicResults.map((item) => {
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
                              <span className="truncate text-[13px] text-[#202124]">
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

        {/* 2. GOOGLE AI MODE (Dedicated AI Mode Layout — No Search Input Bar, Query Pill, 2-Column + Ask Anything) */}
        {surface === "ai_mode" && (
          <div className="bg-white">
            <GoogleAiModeHeader
              query={report.query}
              onSelectAll={() => onChangeSurface("google")}
            />

            <div className="px-4 py-6 sm:px-8">
              <div className="mx-auto grid max-w-[1040px] grid-cols-1 gap-8 lg:grid-cols-12">
                <div className="space-y-5 lg:col-span-7">
                  {aiModeImages.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {aiModeImages.map((img, i) => (
                        <a
                          key={i}
                          href={img.link ?? "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="overflow-hidden rounded-xl border border-[#dadce0] bg-[#f8f9fa]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.thumbnail || img.image}
                            alt={img.title || "AI Mode visual"}
                            className="h-24 w-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}

                  <StructuredAiBlocks
                    blocks={aiModeBlocks}
                    fallbackText={report.aiModeAnswer}
                    refs={preview.aiModeRefs}
                  />

                  {targetDomain && !targetRow?.aiModeCited && (
                    <div className="inline-flex max-w-full flex-wrap items-center gap-3 rounded-lg bg-[#be123c] px-3.5 py-2 text-xs text-white">
                      <div className="flex items-center gap-2">
                        <AlertTriangle
                          className="h-3.5 w-3.5 shrink-0 text-white"
                          aria-hidden="true"
                        />
                        <span>
                          <code className="font-mono font-semibold text-white">
                            {targetDomain}
                          </code>{" "}
                          not cited in AI Mode
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={onJumpToFix}
                        className="shrink-0 rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-[#be123c] transition hover:bg-rose-50 active:translate-y-px"
                      >
                        Fix &rarr;
                      </button>
                    </div>
                  )}

                  {/* Muted AI Mode Follow-up Composer */}
                  <div className="pt-2">
                    <div className="flex items-center justify-between rounded-2xl border border-[#dadce0] bg-[#f8f9fa] px-4 py-3 text-sm text-[#5f6368]">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#1f1f1f] shadow-2xs">
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span>Ask anything</span>
                      </div>
                      <Mic className="h-4 w-4 text-[#5f6368]" aria-hidden="true" />
                    </div>
                  </div>
                </div>

                <aside className="lg:col-span-5">
                  <SourceCardsRail
                    refs={preview.aiModeRefs}
                    targetDomain={targetDomain}
                    competitorDomain={competitorDomain}
                  />
                </aside>
              </div>
            </div>
          </div>
        )}

        {/* 3. CHATGPT (Centered Conversation Layout — No Search Chrome, Unboxed Assistant) */}
        {surface === "chatgpt" && (
          <div className="bg-white">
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
              <div className="flex justify-end">
                <div className="max-w-[75%] rounded-3xl bg-[#f4f4f4] px-5 py-3 text-[15px] leading-[1.5] text-[#0d0d0d]">
                  {report.query}
                </div>
              </div>

              <div className="space-y-4">
                <ChatGptMarkdownBody
                  text={report.chatGptAnswer}
                  statusNote={
                    report.surfacesMeta.find((s) => s.surface === "chatgpt")
                      ?.note
                  }
                  aiModeRefCount={preview.aiModeRefs.length}
                  onViewAiMode={() => onChangeSurface("ai_mode")}
                  onRetryAudit={onRetryAudit}
                />

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e5e5] bg-[#fafafa] px-3 py-1 text-xs font-medium text-[#0d0d0d]">
                    <Globe className="h-3.5 w-3.5 text-[#5d5d5d]" aria-hidden="true" />
                    <span>
                      Sources ({preview.chatGptMatches.length})
                    </span>
                  </span>

                  {preview.chatGptMatches.map((m) => (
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
