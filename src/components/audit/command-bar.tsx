"use client";

import { useId, useState } from "react";
import {
  Database,
  Loader2,
  Play,
  Radio,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  STAGE_PRESETS,
  type PresetDefinition,
} from "@/hooks/use-audit-workbench";
import type { SupportedCountry } from "@/lib/geo/types";

interface CommandBarProps {
  query: string;
  onQueryChange: (val: string) => void;
  targetDomain: string;
  onTargetDomainChange: (val: string) => void;
  competitorDomain: string;
  onCompetitorDomainChange: (val: string) => void;
  country: SupportedCountry;
  onCountryChange: (val: SupportedCountry) => void;
  mode: "cached" | "live";
  onModeChange: (val: "cached" | "live") => void;
  forceRefresh: boolean;
  onForceRefreshChange: (val: boolean) => void;
  loading: boolean;
  onSubmit: () => void;
  onCancel: () => void;
  onSelectPreset: (preset: PresetDefinition) => void;
}

export function CommandBar({
  query,
  onQueryChange,
  targetDomain,
  onTargetDomainChange,
  competitorDomain,
  onCompetitorDomainChange,
  country,
  onCountryChange,
  mode,
  onModeChange,
  forceRefresh,
  onForceRefreshChange,
  loading,
  onSubmit,
  onCancel,
  onSelectPreset,
}: CommandBarProps) {
  const baseId = useId();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSubmit();
  }

  return (
    <section className="no-print rounded-xl border border-[#e4e4e7] bg-white p-4">
      <search aria-label="GEO Citation Audit Controls">
        <form onSubmit={handleFormSubmit} className="space-y-3">
          {/* Row 1: Primary Query + Mobile Filter Toggle + Run/Cancel */}
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <label
                htmlFor={`${baseId}-query`}
                className="mb-1 block text-[11px] font-medium text-[#52525b]"
              >
                Search Query
              </label>
              <div className="relative flex items-center">
                <input
                  id={`${baseId}-query`}
                  name="query"
                  type="text"
                  required
                  disabled={loading}
                  value={query}
                  onChange={(e) => onQueryChange(e.target.value)}
                  placeholder="e.g. best payment gateway for Indian startups"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="min-h-[38px] w-full rounded-lg border border-[#e4e4e7] bg-white pr-8 pl-3 text-sm text-[#18181b] placeholder:text-[#71717a] disabled:bg-[#f4f4f5] disabled:text-[#71717a]"
                />
                {query && !loading && (
                  <button
                    type="button"
                    onClick={() => onQueryChange("")}
                    aria-label="Clear search query"
                    className="absolute right-2 rounded p-1 text-[#71717a] transition hover:bg-[#f4f4f5] hover:text-[#18181b]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Secondary Fields: visible on lg+, collapsible on mobile */}
            <div
              className={`${
                mobileFiltersOpen ? "grid" : "hidden"
              } grid-cols-1 gap-2.5 sm:grid-cols-3 lg:col-span-5 lg:grid lg:grid-cols-12`}
            >
              <div className="lg:col-span-4">
                <label
                  htmlFor={`${baseId}-target`}
                  className="mb-1 block text-[11px] font-medium text-[#52525b]"
                >
                  Target Domain
                </label>
                <input
                  id={`${baseId}-target`}
                  name="targetDomain"
                  type="text"
                  disabled={loading}
                  value={targetDomain}
                  onChange={(e) => onTargetDomainChange(e.target.value)}
                  placeholder="razorpay.com"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="min-h-[38px] w-full rounded-lg border border-[#e4e4e7] bg-white px-3 font-mono text-xs text-[#18181b] placeholder:text-[#71717a] disabled:bg-[#f4f4f5]"
                />
              </div>

              <div className="lg:col-span-4">
                <label
                  htmlFor={`${baseId}-rival`}
                  className="mb-1 block text-[11px] font-medium text-[#52525b]"
                >
                  Rival Domain
                </label>
                <input
                  id={`${baseId}-rival`}
                  name="competitorDomain"
                  type="text"
                  disabled={loading}
                  value={competitorDomain}
                  onChange={(e) => onCompetitorDomainChange(e.target.value)}
                  placeholder="cashfree.com"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="min-h-[38px] w-full rounded-lg border border-[#e4e4e7] bg-white px-3 font-mono text-xs text-[#18181b] placeholder:text-[#71717a] disabled:bg-[#f4f4f5]"
                />
              </div>

              <div className="lg:col-span-4">
                <label
                  htmlFor={`${baseId}-country`}
                  className="mb-1 block text-[11px] font-medium text-[#52525b]"
                >
                  Region
                </label>
                <select
                  id={`${baseId}-country`}
                  name="country"
                  disabled={loading}
                  value={country}
                  onChange={(e) =>
                    onCountryChange(e.target.value as SupportedCountry)
                  }
                  className="min-h-[38px] w-full rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-xs font-medium text-[#18181b] disabled:bg-[#f4f4f5]"
                >
                  <option value="in">India (.co.in)</option>
                  <option value="us">US (.com)</option>
                  <option value="uk">UK (.co.uk)</option>
                </select>
              </div>
            </div>

            {/* Mode Switch + Run/Cancel CTA */}
            <div className="flex flex-wrap items-end justify-between gap-2 lg:col-span-3 lg:justify-end">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((v) => !v)}
                aria-expanded={mobileFiltersOpen}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e4e4e7] bg-[#f4f4f5] px-3 text-xs font-medium text-[#18181b] lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Filters ({country.toUpperCase()} ·{" "}
                  {mode === "cached" ? "Cached" : "Live"})
                </span>
              </button>

              {loading ? (
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-[#fff1f2] px-4 py-2 text-xs font-semibold text-[#be123c] transition hover:bg-rose-100 active:translate-y-px lg:flex-none"
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Cancel Run</span>
                </button>
              ) : (
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#4f46e5] px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 active:translate-y-px lg:flex-none"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Run Audit</span>
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Presets + Execution Mode + Bypass Cache */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#e4e4e7] pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-[#71717a]">
                Presets:
              </span>
              {STAGE_PRESETS.map((preset) => {
                const isActive =
                  query.trim().toLowerCase() === preset.query.toLowerCase() &&
                  country === preset.country;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={loading}
                    onClick={() => onSelectPreset(preset)}
                    className={`min-h-[30px] rounded-md border px-2.5 py-1 text-xs font-medium transition duration-150 active:translate-y-px disabled:opacity-50 ${
                      isActive
                        ? "border-[#4338ca]/40 bg-[#eef2ff] text-[#4338ca]"
                        : "border-[#e4e4e7] bg-[#fafafa] text-[#52525b] hover:border-zinc-300 hover:text-[#18181b]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {mode === "live" && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#52525b]">
                  <input
                    type="checkbox"
                    checked={forceRefresh}
                    disabled={loading}
                    onChange={(e) => onForceRefreshChange(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[#e4e4e7] accent-[#4f46e5]"
                  />
                  <span>Bypass Cache</span>
                </label>
              )}

              <div
                role="group"
                aria-label="Execution mode"
                className="inline-flex rounded-lg border border-[#e4e4e7] bg-[#f4f4f5] p-0.5"
              >
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => onModeChange("cached")}
                  aria-pressed={mode === "cached"}
                  className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition duration-150 ${
                    mode === "cached"
                      ? "bg-white text-[#18181b] shadow-2xs"
                      : "text-[#52525b] hover:text-[#18181b]"
                  }`}
                >
                  <Database className="h-3 w-3" aria-hidden="true" />
                  <span>Cached Demo (0 cr)</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => onModeChange("live")}
                  aria-pressed={mode === "live"}
                  className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition duration-150 ${
                    mode === "live"
                      ? "bg-[#18181b] text-white shadow-2xs"
                      : "text-[#52525b] hover:text-[#18181b]"
                  }`}
                >
                  <Radio className="h-3 w-3" aria-hidden="true" />
                  <span>Live Run (~32–37 cr)</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      </search>
    </section>
  );
}
