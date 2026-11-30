"use client";

import { useMemo, useState } from "react";
import { Database, ShieldCheck } from "lucide-react";
import { CopyButton } from "@/components/ui/copy-button";
import type { SessionTelemetryLog } from "@/hooks/use-audit-workbench";
import type { AuditReportPayload } from "@/lib/geo/types";

type RawEndpointTab =
  | "google"
  | "ai_overview"
  | "ai_mode"
  | "chatgpt"
  | "scrape";

interface RawTelemetryLensProps {
  active: boolean;
  report: AuditReportPayload;
  sessionLogs: SessionTelemetryLog[];
  savedCredits: number;
}

export function RawTelemetryLens({
  active,
  report,
  sessionLogs,
  savedCredits,
}: RawTelemetryLensProps) {
  const [selectedEndpoint, setSelectedEndpoint] =
    useState<RawEndpointTab>("google");

  // Lazy-format raw JSON only when the Raw & Telemetry lens is active.
  const formattedPayload = useMemo(() => {
    if (!active) return "";
    const raw = report.rawPayloads;
    if (!raw) {
      return JSON.stringify(
        {
          notice: "Raw upstream payloads not attached for this run.",
          surfacesMeta: report.surfacesMeta,
        },
        null,
        2,
      );
    }

    switch (selectedEndpoint) {
      case "google":
        return JSON.stringify(raw.google ?? {}, null, 2);
      case "ai_overview":
        return JSON.stringify(raw.aiOverview ?? {}, null, 2);
      case "ai_mode":
        return JSON.stringify(raw.aiMode ?? {}, null, 2);
      case "chatgpt":
        return JSON.stringify(raw.chatGpt ?? {}, null, 2);
      case "scrape":
        return [
          `# Target Markdown (${raw.targetMarkdown?.url ?? "N/A"})`,
          raw.targetMarkdown?.content ?? "No target Markdown scraped.",
          ...(raw.rivalMarkdown
            ? [
                "",
                `# Rival Markdown (${raw.rivalMarkdown.url})`,
                raw.rivalMarkdown.content,
              ]
            : []),
          "",
          `# AI Winner Markdown (${raw.winnerMarkdown?.url ?? "N/A"})`,
          raw.winnerMarkdown?.content ?? "No winner Markdown scraped.",
        ].join("\n");
    }
  }, [active, report, selectedEndpoint]);

  const activeMeta = report.surfacesMeta.find((s) =>
    selectedEndpoint === "scrape"
      ? s.surface === "scrape_target" ||
        s.surface === "scrape_rival" ||
        s.surface === "scrape_winner"
      : s.surface === selectedEndpoint,
  );

  const tabs: Array<{ id: RawEndpointTab; label: string }> = [
    { id: "google", label: "/google" },
    { id: "ai_overview", label: "/google/ai_overview" },
    { id: "ai_mode", label: "/google/ai_mode" },
    { id: "chatgpt", label: "/chatgpt" },
    { id: "scrape", label: "/scrape (URLs)" },
  ];

  return (
    <div className="space-y-4">
      {/* Endpoint Sub-Switcher + Status + Single Copy Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {tabs.map((tab) => {
            const isSelected = selectedEndpoint === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedEndpoint(tab.id)}
                aria-pressed={isSelected}
                className={`min-h-[32px] shrink-0 rounded-full border px-3 py-1 font-mono text-xs font-medium transition ${
                  isSelected
                    ? "border-[#18181b] bg-[#18181b] text-white"
                    : "border-[#e4e4e7] bg-white text-[#52525b] hover:text-[#18181b]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeMeta && (
            <span className="font-mono text-xs text-[#52525b] tabular-nums">
              Status:{" "}
              <strong
                className={
                  activeMeta.status === "OK"
                    ? "text-[#047857]"
                    : activeMeta.status === "NOT_PRESENT"
                      ? "text-[#52525b]"
                      : "text-[#be123c]"
                }
              >
                {activeMeta.status} ({activeMeta.httpStatus})
              </strong>{" "}
              · {activeMeta.latencyMs}ms ·{" "}
              {activeMeta.cacheHit ? "0 cr (cached)" : `${activeMeta.estimatedCredits} cr`}
            </span>
          )}
          <CopyButton
            text={formattedPayload}
            label={selectedEndpoint === "scrape" ? "Copy Markdown" : "Copy Raw JSON"}
          />
        </div>
      </div>

      {/* 2-Column Inspector: Left Dark JSON Viewer, Right Telemetry & SQLite Log */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b0f17] lg:col-span-8">
          <pre className="max-h-[540px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-100">
            {formattedPayload}
          </pre>
        </div>

        <div className="space-y-4 lg:col-span-4">
          {/* Session Credit Telemetry */}
          <section className="rounded-xl border border-[#e4e4e7] bg-white p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[#52525b]">
              Session Credit Telemetry
            </h2>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-[#52525b]">Audit Spent</dt>
                <dd className="font-mono font-semibold text-[#18181b] tabular-nums">
                  {report.totalEstimatedCredits} cr
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#52525b]">Cache Saved</dt>
                <dd className="font-mono font-semibold text-[#047857] tabular-nums">
                  {savedCredits} cr
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-[#e4e4e7] pt-2.5">
                <dt className="text-[#52525b]">API Key Guard</dt>
                <dd className="inline-flex items-center gap-1 rounded bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-medium text-[#047857]">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  <span>Server-only</span>
                </dd>
              </div>
            </dl>
          </section>

          {/* Credit Audit Log */}
          <section className="rounded-xl border border-[#e4e4e7] bg-white p-4">
            <div className="flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-[#52525b]" aria-hidden="true" />
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[#52525b]">
                Credit Audit Log
              </h2>
            </div>

            {sessionLogs.length === 0 ? (
              <p className="mt-3 text-xs text-[#71717a]">
                No live telemetry calls recorded yet in this session.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="border-b border-[#e4e4e7] text-[#71717a]">
                    <tr>
                      <th scope="col" className="py-1.5 pr-2 font-medium">
                        Endpoint
                      </th>
                      <th scope="col" className="px-2 py-1.5 font-medium">
                        Cache
                      </th>
                      <th scope="col" className="px-2 py-1.5 font-medium">
                        Cr
                      </th>
                      <th scope="col" className="py-1.5 pl-2 font-medium">
                        HTTP
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e4e4e7]">
                    {sessionLogs.slice(0, 12).map((log) => (
                      <tr key={log.id}>
                        <td className="py-1.5 pr-2 text-[#18181b]">
                          {log.endpoint}
                        </td>
                        <td className="px-2 py-1.5">
                          <span
                            className={
                              log.cache_hit
                                ? "font-semibold text-[#047857]"
                                : "text-[#71717a]"
                            }
                          >
                            {log.cache_hit ? "HIT" : "MISS"}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-[#18181b] tabular-nums">
                          {log.estimated_credits}
                        </td>
                        <td className="py-1.5 pl-2 text-[#52525b] tabular-nums">
                          {log.status_code}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
