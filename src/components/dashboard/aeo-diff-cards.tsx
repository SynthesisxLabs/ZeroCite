"use client";

import { useEffect, useState } from "react";
import {
  RiAlertLine,
  RiArrowDownCircleFill,
  RiArrowUpCircleFill,
  RiCheckboxCircleLine,
  RiExternalLinkLine,
  RiGitBranchLine,
  RiSparkling2Line,
  RiSubtractLine,
  RiTerminalBoxLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import type { AuditHistoryDiff } from "@/lib/geo/history-diff";
import type { AuditReportPayload } from "@/lib/geo/types";

export function AeoAnswerBoxCard({
  report,
}: {
  report: AuditReportPayload | null;
}) {
  const answerBox = report?.answerBox ?? null;
  const targetDomain = report?.targetDomain?.toLowerCase() ?? "";
  const boxDomain = answerBox?.domain?.toLowerCase() ?? "";
  const targetOwnsBox = Boolean(
    targetDomain && boxDomain && boxDomain === targetDomain,
  );

  return (
    <section className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-status-yellow-background text-status-yellow-text">
            <RiSparkling2Line className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-body-medium font-semibold text-text-primary">
              AEO Answer Box / Featured Snippet
            </h3>
            <p className="text-caption-1-regular text-text-secondary">
              Zero-extra-credit Google Search position-zero capture
            </p>
          </div>
        </div>
        {answerBox ? (
          <Chip
            variant="caption"
            color={targetOwnsBox ? "lime" : "yellow"}
          >
            {targetOwnsBox ? "Target Won" : boxDomain || "Captured"}
          </Chip>
        ) : (
          <Chip variant="caption" color="neutral">
            None detected
          </Chip>
        )}
      </div>

      {answerBox ? (
        <div className="mt-3 rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-body-medium font-medium text-text-primary">
              {answerBox.title || answerBox.domain || "Featured Snippet"}
            </span>
            {answerBox.link && (
              <a
                href={answerBox.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-caption-1-medium text-status-blue-text hover:underline"
              >
                <span>Source</span>
                <RiExternalLinkLine className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
          <p className="mt-1.5 line-clamp-3 text-body-regular leading-relaxed text-text-secondary">
            {answerBox.snippet || "Answer box detected without text snippet."}
          </p>
        </div>
      ) : (
        <p className="mt-3 text-body-regular leading-relaxed text-text-secondary">
          No Google Answer Box or Featured Snippet appeared for this query. Use
          the Direct-Answer Lead + Q&amp;A patch to compete for position zero.
        </p>
      )}
    </section>
  );
}

export function CitationDiffHistoryCard({
  report,
}: {
  report: AuditReportPayload | null;
}) {
  const [diff, setDiff] = useState<AuditHistoryDiff | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (!report?.query) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams({ query: report.query });
    if (report.targetDomain) {
      params.set("targetDomain", report.targetDomain);
    }

    fetch(`/api/audit/diff?${params.toString()}`)
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) {
          const data = (await res.json()) as { diff?: AuditHistoryDiff };
          setDiff(data.diff ?? null);
          setStatusNote(null);
          return;
        }
        setDiff(null);
        if (res.status === 401) {
          setStatusNote("Sign in to track before-vs-after citation diffs across runs.");
        } else if (res.status === 404) {
          setStatusNote("Run a second audit on this query to unlock before-vs-after diff.");
        } else {
          setStatusNote(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDiff(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [report?.auditId, report?.query, report?.targetDomain]);

  return (
    <section className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-status-blue-background text-status-blue-text">
            <RiGitBranchLine className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-body-medium font-semibold text-text-primary">
              Retention Diff &amp; MCP Ready
            </h3>
            <p className="text-caption-1-regular text-text-secondary">
              Before-vs-after citation lift &amp; agentic MCP endpoint
            </p>
          </div>
        </div>

        {diff ? (
          <Chip
            variant="caption"
            color={diff.regressionDetected ? "rose" : "lime"}
            className="gap-1"
          >
            {diff.regressionDetected ? (
              <>
                <RiAlertLine className="h-3.5 w-3.5" aria-hidden="true" />
                Regression
              </>
            ) : (
              <>
                <RiCheckboxCircleLine className="h-3.5 w-3.5" aria-hidden="true" />
                Tracked
              </>
            )}
          </Chip>
        ) : (
          <Chip variant="caption" color="neutral" className="gap-1 font-mono">
            <RiTerminalBoxLine className="h-3.5 w-3.5" aria-hidden="true" />
            /api/mcp
          </Chip>
        )}
      </div>

      {diff ? (
        <div className="mt-3 space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-border-primary-default bg-background-secondary-default px-2.5 py-2">
              <div className="text-caption-1-regular text-text-secondary">AI Surfaces</div>
              <div className="mt-0.5 flex items-center gap-1 font-mono text-body-medium font-semibold text-text-primary tabular-nums">
                {diff.targetAiSurfaceDelta > 0 ? (
                  <RiArrowUpCircleFill className="h-4 w-4 text-status-lime-text" />
                ) : diff.targetAiSurfaceDelta < 0 ? (
                  <RiArrowDownCircleFill className="h-4 w-4 text-status-rose-text" />
                ) : (
                  <RiSubtractLine className="h-4 w-4 text-text-secondary" />
                )}
                <span>
                  {diff.targetAiSurfaceBefore}/3 → {diff.targetAiSurfaceAfter}/3
                </span>
              </div>
            </div>
            <div className="rounded-lg border border-border-primary-default bg-background-secondary-default px-2.5 py-2">
              <div className="text-caption-1-regular text-text-secondary">CiteScore</div>
              <div className="mt-0.5 font-mono text-body-medium font-semibold text-text-primary tabular-nums">
                {diff.targetCiteScoreDelta !== null
                  ? `${diff.targetCiteScoreDelta >= 0 ? "+" : ""}${diff.targetCiteScoreDelta}`
                  : "—"}
              </div>
            </div>
            <div className="rounded-lg border border-border-primary-default bg-background-secondary-default px-2.5 py-2">
              <div className="text-caption-1-regular text-text-secondary">AEO Box</div>
              <div className="mt-0.5 truncate font-mono text-caption-1-medium font-semibold text-text-primary">
                {diff.answerBoxChange}
              </div>
            </div>
          </div>
          <p className="text-body-regular leading-relaxed text-text-secondary">
            {diff.summary}
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <p className="text-body-regular leading-relaxed text-text-secondary">
            {statusNote ??
              "Compare consecutive audits to measure CiteScore, AEO Answer Box, and AI citation lift."}
          </p>
          <div className="rounded-lg border border-border-primary-default bg-background-secondary-default px-2.5 py-1.5 font-mono text-caption-1-regular text-text-secondary">
            MCP tools: run_aeo_geo_audit · score_page_markdown · generate_geo_patch
          </div>
        </div>
      )}
    </section>
  );
}
