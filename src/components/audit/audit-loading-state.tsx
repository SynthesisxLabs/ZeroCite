"use client";

import { useEffect, useState } from "react";
import { Globe, Mic, Plus, Sparkles } from "lucide-react";
import type { ActiveLens, PreviewSurface } from "@/hooks/use-audit-workbench";

interface AuditLoadingStateProps {
  query: string;
  mode: "cached" | "live";
  activeLens: ActiveLens;
  previewSurface: PreviewSurface;
}

const PIPELINE_STEPS = [
  {
    surface: "Google Search & AI Overview",
    detail: "Checking organic Top 10, forums, PAA & 2-min AI Overview link",
  },
  {
    surface: "Google AI Mode",
    detail: "Checking synthesized text blocks, hidden references & shopping",
  },
  {
    surface: "ChatGPT",
    detail: "Checking assistant conversation turns & brand mentions",
  },
  {
    surface: "2-URL Page Scrape",
    detail: "Waiting to extract Markdown for top skipped & AI-cited URLs",
  },
];

export function AuditLoadingState({
  query,
  mode,
  activeLens,
  previewSurface,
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
              <span>Searching the web and drafting response...</span>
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

  // 2. Google AI Mode Preview Loading State (Slim nav + query pill + staggered shimmer lines)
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
                  <span>Searching &amp; synthesizing sources...</span>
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

  // 3. Default / Diagnosis / Raw / Google All Line-by-Line Honest Search Feed
  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Running GEO audit"
      className="no-print rounded-xl border border-[#e4e4e7] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] pb-3.5">
        <div className="flex items-center gap-2.5">
          <span
            className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#4f46e5]"
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-[#18181b]">
            {mode === "live"
              ? "Running parallel 4-surface search & 2-URL Markdown pass..."
              : "Hydrating cached snapshot..."}
          </span>
        </div>
        <span className="font-mono text-xs text-[#71717a] tabular-nums">
          Elapsed {elapsedLabel}
        </span>
      </div>

      <ul className="mt-4 divide-y divide-[#e4e4e7]">
        {PIPELINE_STEPS.map((step, idx) => (
          <li
            key={step.surface}
            className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  idx < 3
                    ? "animate-pulse bg-[#4f46e5]"
                    : "bg-[#a1a1aa]"
                }`}
                aria-hidden="true"
              />
              <div>
                <div className="text-xs font-medium text-[#18181b]">
                  {step.surface}
                </div>
                <div className="text-[11px] text-[#71717a]">{step.detail}</div>
              </div>
            </div>

            <div className="w-full sm:w-44">
              <div
                className="line-shimmer h-2.5 rounded-full"
                style={{
                  width: `${88 - idx * 10}%`,
                  animationDelay: `${idx * 180}ms`,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
