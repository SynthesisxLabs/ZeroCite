"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Globe,
  Loader2,
  Mic,
  Plus,
  Sparkles,
} from "lucide-react";
import type {
  ActiveLens,
  AuditStage,
  PreviewSurface,
} from "@/hooks/use-audit-workbench";
import type { SupportedCountry, SurfaceExecutionMeta } from "@/lib/geo/types";

interface AuditLoadingStateProps {
  query: string;
  country: SupportedCountry;
  mode: "cached" | "live";
  auditStage: AuditStage;
  activeLens: ActiveLens;
  previewSurface: PreviewSurface;
  surfacesMeta?: SurfaceExecutionMeta[];
  onCancel: () => void;
}

function StepIndicator({
  state,
}: {
  state: "pending" | "active" | "done";
}) {
  if (state === "done") {
    return (
      <CheckCircle2
        className="h-4 w-4 shrink-0 text-[#047857]"
        aria-hidden="true"
      />
    );
  }
  if (state === "active") {
    return (
      <Loader2
        className="h-4 w-4 shrink-0 animate-spin text-[#4f46e5]"
        aria-hidden="true"
      />
    );
  }
  return (
    <Circle
      className="h-4 w-4 shrink-0 text-[#d4d4d8]"
      aria-hidden="true"
    />
  );
}

export function AuditLoadingState({
  query,
  country,
  mode,
  auditStage,
  activeLens,
  previewSurface,
  surfacesMeta,
  onCancel,
}: AuditLoadingStateProps) {
  const [elapsedTenths, setElapsedTenths] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsedTenths(Math.floor((Date.now() - started) / 100));
    }, 100);
    return () => clearInterval(timer);
  }, []);

  const elapsedLabel = `${(elapsedTenths / 10).toFixed(1)}s`;

  // 1. ChatGPT Preview Loading State (True chat feel: user bubble + pulsing thinking dot)
  if (activeLens === "preview" && previewSurface === "chatgpt") {
    return (
      <section
        role="status"
        aria-live="polite"
        aria-label="Loading ChatGPT preview"
        className="no-print overflow-hidden rounded-xl border border-[#e4e4e7] bg-white"
      >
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
          <span className="font-mono text-[11px] text-[#71717a] tabular-nums">
            {elapsedLabel}
          </span>
        </div>

        <div className="mx-auto max-w-[768px] space-y-6 px-5 py-7">
          <div className="flex justify-end">
            <div className="max-w-[75%] rounded-3xl bg-[#f4f4f4] px-5 py-3 text-[15px] leading-[1.5] text-[#0d0d0d]">
              {query}
            </div>
          </div>

          <div className="space-y-3.5">
            <div className="flex items-center gap-2.5 text-[14px] font-medium text-[#5d5d5d]">
              <span
                className="h-3 w-3 animate-pulse rounded-full bg-[#0d0d0d]"
                aria-hidden="true"
              />
              <span>
                {auditStage === "auditing"
                  ? "Searching the web and drafting response..."
                  : "Finalizing sources..."}
              </span>
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="line-shimmer h-3.5 w-[92%] rounded-full" />
              <div className="line-shimmer h-3.5 w-[78%] rounded-full" />
              <div className="line-shimmer h-3.5 w-[56%] rounded-full" />
            </div>
          </div>

          <div className="pt-4">
            <div className="flex items-center justify-between rounded-3xl border border-[#e5e5e5] bg-white px-4 py-2.5 text-sm text-[#8e8ea0]">
              <div className="flex items-center gap-2.5">
                <Plus className="h-4 w-4 text-[#0d0d0d]" aria-hidden="true" />
                <span>Ask anything</span>
              </div>
              <Mic className="h-4 w-4 text-[#0d0d0d]" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 2. Google AI Mode Preview Loading State
  if (activeLens === "preview" && previewSurface === "ai_mode") {
    return (
      <section
        role="status"
        aria-live="polite"
        aria-label="Loading Google AI Mode preview"
        className="no-print overflow-hidden rounded-xl border border-[#e4e4e7] bg-white"
      >
        <div className="border-b border-[#dadce0] bg-white px-4 pt-3 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-5 text-[13px]">
              <span className="border-b-[3px] border-[#1f1f1f] pb-2.5 font-semibold text-[#1f1f1f]">
                AI Mode
              </span>
              <span className="pb-2.5 text-[#5f6368]">All</span>
              <span className="pb-2.5 text-[#5f6368]">Videos</span>
              <span className="pb-2.5 text-[#5f6368]">Images</span>
            </div>
            <div className="mb-2 max-w-full truncate rounded-2xl bg-[#f1f3f4] px-3.5 py-1.5 text-[13px] font-medium text-[#202124]">
              {query}
            </div>
          </div>
        </div>

        <div className="px-4 py-6 sm:px-8">
          <div className="mx-auto grid max-w-[1040px] grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between text-xs font-medium text-[#5f6368]">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles
                    className="h-3.5 w-3.5 animate-pulse text-[#1a73e8]"
                    aria-hidden="true"
                  />
                  <span>
                    {auditStage === "auditing"
                      ? "Searching & synthesizing sources..."
                      : "Opening AI Mode results..."}
                  </span>
                </span>
                <span className="font-mono text-[11px] tabular-nums">
                  {elapsedLabel}
                </span>
              </div>
              <div className="space-y-2.5">
                <div className="line-shimmer h-3.5 w-[96%] rounded-full" />
                <div className="line-shimmer h-3.5 w-[88%] rounded-full" />
                <div className="line-shimmer h-3.5 w-[72%] rounded-full" />
                <div className="line-shimmer mt-4 h-3.5 w-[84%] rounded-full" />
                <div className="line-shimmer h-3.5 w-[64%] rounded-full" />
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-[#dadce0] bg-white p-4 lg:col-span-5">
              <div className="line-shimmer h-3 w-28 rounded-full" />
              <div className="line-shimmer h-10 w-full rounded-lg" />
              <div className="line-shimmer h-10 w-full rounded-lg" />
              <div className="line-shimmer h-10 w-[85%] rounded-lg" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 3. Centered Honest Step-by-Step Audit Card (tracks real client phases)
  const step1State: "pending" | "active" | "done" =
    auditStage === "auditing" ? "active" : "done";
  const step2State: "pending" | "active" | "done" =
    auditStage === "auditing"
      ? "pending"
      : auditStage === "syncing_telemetry"
        ? "active"
        : "done";

  const coreSurfaces =
    surfacesMeta?.filter(
      (s) =>
        s.surface === "google" ||
        s.surface === "ai_overview" ||
        s.surface === "ai_mode" ||
        s.surface === "chatgpt",
    ) ?? [];

  return (
    <div className="no-print flex justify-center py-6">
      <section
        role="status"
        aria-live="polite"
        aria-label="Running ZeroCite audit"
        className="w-full max-w-lg rounded-xl border border-[#e4e4e7] bg-white p-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#e4e4e7] pb-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[#18181b]">
              Auditing &ldquo;{query}&rdquo;
            </h2>
            <p className="mt-0.5 text-[11px] text-[#71717a]">
              {mode === "live" ? "Live Run" : "Cached Demo"} ·{" "}
              {country.toUpperCase()}
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs font-medium text-[#52525b] tabular-nums">
            {elapsedLabel}
          </span>
        </div>

        <ol className="mt-4 space-y-4">
          <li className="flex items-start gap-3">
            <div className="mt-0.5">
              <StepIndicator state={step1State} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#18181b]">
                4-Surface Search, 2-URL Scrape &amp; GEO Diff
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#71717a]">
                {step1State === "active"
                  ? "Running Google Search, AI Overview, AI Mode, ChatGPT & Markdown extraction via /api/audit"
                  : "Audit pipeline completed"}
              </p>

              {auditStage === "completing" && coreSurfaces.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {coreSurfaces.map((s) => (
                    <span
                      key={s.surface}
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                        s.status === "OK"
                          ? "bg-[#ecfdf5] text-[#047857]"
                          : s.status === "NOT_PRESENT"
                            ? "bg-[#f4f4f5] text-[#52525b]"
                            : "bg-[#fff1f2] text-[#be123c]"
                      }`}
                    >
                      {s.surface}: {s.status}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </li>

          <li className="flex items-start gap-3">
            <div className="mt-0.5">
              <StepIndicator state={step2State} />
            </div>
            <div className="min-w-0 flex-1">
              <div
                className={`text-xs font-semibold ${
                  step2State === "pending"
                    ? "text-[#71717a]"
                    : "text-[#18181b]"
                }`}
              >
                Syncing Account Credits &amp; Telemetry Log
              </div>
              <p className="mt-0.5 text-[11px] text-[#71717a]">
                {step2State === "pending"
                  ? "Waiting for audit response"
                  : step2State === "active"
                    ? "Fetching /api/account and /api/telemetry in parallel"
                    : "Credits & audit log synced"}
              </p>
            </div>
          </li>
        </ol>

        <div className="mt-5 flex items-center justify-between border-t border-[#e4e4e7] pt-3">
          <span className="text-[11px] text-[#71717a]">
            {auditStage === "completing"
              ? "Opening results..."
              : "In progress"}
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#e4e4e7] bg-white px-3 py-1 text-xs font-medium text-[#52525b] transition hover:bg-[#f4f4f5] hover:text-[#18181b]"
          >
            Cancel Run
          </button>
        </div>
      </section>
    </div>
  );
}
