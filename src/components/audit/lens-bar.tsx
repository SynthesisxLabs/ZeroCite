"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Download,
  Eye,
  FileCode2,
  FileJson,
  FileText,
  LayoutGrid,
  Terminal,
} from "lucide-react";
import { StatusDot, type StatusTone } from "@/components/ui/status-dot";
import type { ActiveLens } from "@/hooks/use-audit-workbench";
import type { AuditReportPayload } from "@/lib/geo/types";

interface LensBarProps {
  baseId: string;
  activeLens: ActiveLens;
  onChangeLens: (lens: ActiveLens) => void;
  loading: boolean;
  errorMsg: string | null;
  report: AuditReportPayload | null;
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function LensBar({
  baseId,
  activeLens,
  onChangeLens,
  loading,
  errorMsg,
  report,
}: LensBarProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<ActiveLens, HTMLButtonElement | null>>({
    diagnosis: null,
    preview: null,
    raw: null,
  });

  useEffect(() => {
    if (!exportOpen) return;
    function handleOutside(e: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setExportOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [exportOpen]);

  const hasPartialError = Boolean(
    report?.surfacesMeta.some((s) => s.status === "ERROR"),
  );

  let statusTone: StatusTone = "ready";
  let statusLabel = "Ready";
  if (loading) {
    statusTone = "running";
    statusLabel = "Auditing 4 Surfaces...";
  } else if (errorMsg && !report) {
    statusTone = "error";
    statusLabel = "Audit Failed";
  } else if (hasPartialError) {
    statusTone = "partial";
    statusLabel = `Partial (${report?.totalEstimatedCredits ?? 0} cr)`;
  } else if (report) {
    statusTone = "ready";
    statusLabel =
      report.mode === "live"
        ? `Audit Ready · ${report.totalEstimatedCredits} cr (Live)`
        : "Audit Ready · 0 cr (Cached)";
  }

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const order: ActiveLens[] = ["diagnosis", "preview", "raw"];
    const idx = order.indexOf(activeLens);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = order[(idx + 1) % order.length];
      onChangeLens(next);
      tabRefs.current[next]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = order[(idx - 1 + order.length) % order.length];
      onChangeLens(prev);
      tabRefs.current[prev]?.focus();
    }
  }

  function getSlug() {
    return (
      report?.query
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48) || "audit"
    );
  }

  function handleExportMarkdown() {
    if (!report) return;
    downloadTextFile(
      `zerocite-${getSlug()}.md`,
      report.exportedMarkdown,
      "text/markdown;charset=utf-8",
    );
    setExportOpen(false);
  }

  function handleExportJson() {
    if (!report) return;
    const { rawPayloads: _omitRaw, ...structuredReport } = report;
    void _omitRaw;
    downloadTextFile(
      `zerocite-${getSlug()}.json`,
      JSON.stringify(structuredReport, null, 2),
      "application/json;charset=utf-8",
    );
    setExportOpen(false);
  }

  function handleExportPdf() {
    setExportOpen(false);
    if (activeLens !== "diagnosis") {
      onChangeLens("diagnosis");
      requestAnimationFrame(() => window.print());
    } else {
      window.print();
    }
  }

  return (
    <div className="no-print sticky top-[57px] z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e4e4e7] bg-white px-4 py-1.5">
      <div className="flex items-center gap-3">
        <StatusDot tone={statusTone} label={statusLabel} />
      </div>

      {/* 3-Way Lens Switcher */}
      <div
        role="tablist"
        aria-label="CiteDiff Workspace Lenses"
        onKeyDown={handleTabKeyDown}
        className="flex w-full items-center justify-between gap-2 border-t border-[#e4e4e7] pt-1 sm:w-auto sm:justify-center sm:gap-6 sm:border-t-0 sm:pt-0"
      >
        <button
          ref={(el) => {
            tabRefs.current.diagnosis = el;
          }}
          type="button"
          role="tab"
          id={`${baseId}-tab-diagnosis`}
          aria-controls={`${baseId}-panel-diagnosis`}
          aria-selected={activeLens === "diagnosis"}
          onClick={() => onChangeLens("diagnosis")}
          className={`inline-flex min-h-[38px] items-center gap-1.5 px-1 text-xs font-semibold transition sm:text-[13px] ${
            activeLens === "diagnosis"
              ? "text-[#18181b]"
              : "text-[#71717a] hover:text-[#18181b]"
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Diagnosis</span>
        </button>

        <button
          ref={(el) => {
            tabRefs.current.preview = el;
          }}
          type="button"
          role="tab"
          id={`${baseId}-tab-preview`}
          aria-controls={`${baseId}-panel-preview`}
          aria-selected={activeLens === "preview"}
          onClick={() => onChangeLens("preview")}
          className={`inline-flex min-h-[38px] items-center gap-1.5 px-1 text-xs font-semibold transition sm:text-[13px] ${
            activeLens === "preview"
              ? "text-[#18181b]"
              : "text-[#71717a] hover:text-[#18181b]"
          }`}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>SERP &amp; AI Preview</span>
        </button>

        <button
          ref={(el) => {
            tabRefs.current.raw = el;
          }}
          type="button"
          role="tab"
          id={`${baseId}-tab-raw`}
          aria-controls={`${baseId}-panel-raw`}
          aria-selected={activeLens === "raw"}
          onClick={() => onChangeLens("raw")}
          className={`inline-flex min-h-[38px] items-center gap-1.5 px-1 text-xs font-semibold transition sm:text-[13px] ${
            activeLens === "raw"
              ? "text-[#18181b]"
              : "text-[#71717a] hover:text-[#18181b]"
          }`}
        >
          <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Raw &amp; Telemetry</span>
        </button>
      </div>

      {/* Export Dropdown (PDF, Markdown, Audit JSON) */}
      <div ref={exportRef} className="relative ml-auto sm:ml-0">
        <button
          type="button"
          disabled={!report}
          aria-expanded={exportOpen}
          aria-haspopup="menu"
          onClick={() => setExportOpen((o) => !o)}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-medium text-[#18181b] transition hover:border-zinc-300 hover:bg-[#f4f4f5] active:translate-y-px disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5 text-[#52525b]" aria-hidden="true" />
          <span>Export</span>
          <ChevronDown className="h-3 w-3 text-[#71717a]" aria-hidden="true" />
        </button>

        {exportOpen && report && (
          <div
            role="menu"
            className="absolute right-0 mt-1.5 w-52 rounded-xl border border-[#e4e4e7] bg-white p-1.5 shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleExportPdf}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#18181b] hover:bg-[#f4f4f5]"
            >
              <FileText className="h-3.5 w-3.5 text-[#4f46e5]" aria-hidden="true" />
              <div>
                <div>Export PDF Report</div>
                <div className="text-[10px] text-[#71717a]">Print-ready vector layout</div>
              </div>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleExportMarkdown}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#18181b] hover:bg-[#f4f4f5]"
            >
              <FileCode2 className="h-3.5 w-3.5 text-[#52525b]" aria-hidden="true" />
              <div>
                <div>Download Markdown (.md)</div>
                <div className="text-[10px] text-[#71717a]">Full audit + patches</div>
              </div>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleExportJson}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#18181b] hover:bg-[#f4f4f5]"
            >
              <FileJson className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
              <div>
                <div>Download Audit JSON</div>
                <div className="text-[10px] text-[#71717a]">Structured matrix &amp; diff</div>
              </div>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
