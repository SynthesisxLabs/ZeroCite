"use client";

import { useCallback, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  GitCompareArrows,
  LogOut,
  Play,
  Database,
  Radio,
  AlertCircle,
  Loader2,
} from "lucide-react";
import type { AuditReportPayload, SupportedCountry } from "@/lib/geo/types";
import type { SanitizedAccountTelemetry } from "@/lib/scrapingdog/types";
import { ApiInspectorDrawer } from "./ApiInspectorDrawer";
import { DivergenceTab } from "./DivergenceTab";
import { PassageDiffTab } from "./PassageDiffTab";
import { RivalProductTab } from "./RivalProductTab";

interface PresetDefinition {
  id: string;
  label: string;
  query: string;
  targetDomain: string;
  competitorDomain: string;
  country: SupportedCountry;
}

const STAGE_PRESETS: PresetDefinition[] = [
  {
    id: "saas-in",
    label: "1. Payment Gateways (IN Paradox)",
    query: "best payment gateway for Indian startups",
    targetDomain: "razorpay.com",
    competitorDomain: "cashfree.com",
    country: "in",
  },
  {
    id: "product-in",
    label: "2. Whey Protein < ₹3,000 (Product Mode)",
    query: "best whey protein under 3000 in India",
    targetDomain: "muscleblaze.com",
    competitorDomain: "avvatarindia.com",
    country: "in",
  },
  {
    id: "api-us",
    label: "3. Web Scraping API for AI Agents",
    query: "best web scraping API for AI agents",
    targetDomain: "scrapingdog.com",
    competitorDomain: "brightdata.com",
    country: "us",
  },
];

type ActiveTab = "matrix" | "rival" | "diff";

interface CiteDiffWorkbenchProps {
  initialReport: AuditReportPayload | null;
  initialAccount: SanitizedAccountTelemetry | null;
  initialLogs: Array<{
    id: number;
    endpoint: string;
    cache_hit: number;
    estimated_credits: number;
    latency_ms: number;
    status_code: number;
    created_at: number;
  }>;
  initialSavedCredits: number;
  userEmail?: string | null;
  isDemoPreview?: boolean;
}

export function CiteDiffWorkbench({
  initialReport,
  initialAccount,
  initialLogs,
  initialSavedCredits,
  userEmail = null,
  isDemoPreview = false,
}: CiteDiffWorkbenchProps) {
  const router = useRouter();
  const baseId = useId();
  const handleSignOut = useCallback(async () => {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } finally {
      router.push("/");
      router.refresh();
    }
  }, [router]);

  const drawerId = `${baseId}-api-inspector`;
  const [query, setQuery] = useState(STAGE_PRESETS[0].query);
  const [targetDomain, setTargetDomain] = useState(STAGE_PRESETS[0].targetDomain);
  const [competitorDomain, setCompetitorDomain] = useState(
    STAGE_PRESETS[0].competitorDomain,
  );
  const [country, setCountry] = useState<SupportedCountry>(
    STAGE_PRESETS[0].country,
  );
  const [mode, setMode] = useState<"cached" | "live">("cached");
  const [activeTab, setActiveTab] = useState<ActiveTab>("matrix");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<AuditReportPayload | null>(initialReport);
  const [account, setAccount] = useState<SanitizedAccountTelemetry | null>(
    initialAccount,
  );
  const [sessionLogs, setSessionLogs] = useState(initialLogs);
  const [totalSavedCredits, setTotalSavedCredits] = useState(initialSavedCredits);

  const tabRefs = useRef<Record<ActiveTab, HTMLButtonElement | null>>({
    matrix: null,
    rival: null,
    diff: null,
  });

  const refreshTelemetry = useCallback(async (refreshAccount = false) => {
    try {
      const [accRes, telRes] = await Promise.all([
        fetch(`/api/account${refreshAccount ? "?refresh=1" : ""}`, {
          cache: "no-store",
        }),
        fetch("/api/telemetry?limit=30", { cache: "no-store" }),
      ]);

      if (accRes.ok) {
        const accData = (await accRes.json()) as SanitizedAccountTelemetry;
        setAccount(accData);
      }
      if (telRes.ok) {
        const telData = (await telRes.json()) as {
          logs: typeof sessionLogs;
          totalCreditsSavedByCache: number;
        };
        setSessionLogs(telData.logs ?? []);
        setTotalSavedCredits(telData.totalCreditsSavedByCache ?? 0);
      }
    } catch {
      // Non-fatal HUD poll error
    }
  }, []);

  const executeAudit = useCallback(
    async (override?: {
      query: string;
      targetDomain: string;
      competitorDomain: string;
      country: SupportedCountry;
      mode: "cached" | "live";
    }) => {
      const payload = override ?? {
        query,
        targetDomain,
        competitorDomain,
        country,
        mode,
      };

      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as AuditReportPayload & { error?: string };
        if (!res.ok) {
          setErrorMsg(data.error ?? `Audit failed with HTTP ${res.status}.`);
          return;
        }
        setReport(data);
        await refreshTelemetry(payload.mode === "live");
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Network failure calling /api/audit.",
        );
      } finally {
        setLoading(false);
      }
    },
    [query, targetDomain, competitorDomain, country, mode, refreshTelemetry],
  );

  function handlePresetClick(preset: PresetDefinition) {
    setQuery(preset.query);
    setTargetDomain(preset.targetDomain);
    setCompetitorDomain(preset.competitorDomain);
    setCountry(preset.country);
    void executeAudit({
      query: preset.query,
      targetDomain: preset.targetDomain,
      competitorDomain: preset.competitorDomain,
      country: preset.country,
      mode,
    });
  }

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!query.trim()) {
      setErrorMsg("Enter a search query to audit.");
      return;
    }
    void executeAudit();
  }

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const order: ActiveTab[] = ["matrix", "rival", "diff"];
    const idx = order.indexOf(activeTab);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = order[(idx + 1) % order.length];
      setActiveTab(next);
      tabRefs.current[next]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = order[(idx - 1 + order.length) % order.length];
      setActiveTab(prev);
      tabRefs.current[prev]?.focus();
    }
  }

  return (
    <div className="min-h-screen bg-[#fafaf9] text-stone-900">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to audit workspace
      </a>

      {/* Top Editorial Navbar */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900 text-white">
              <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-stone-900">
                ZeroCite
              </h1>
              <p className="text-[11px] text-stone-500">
                Open-Source GEO Citation Debugger · Google SERP vs AI Mode vs ChatGPT
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Live Scrapingdog /account Telemetry Pill */}
            <div
              className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-700"
              title="Live Scrapingdog account credit & thread concurrency telemetry"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  account?.configured ? "bg-emerald-500" : "bg-amber-500"
                }`}
                aria-hidden="true"
              />
              {account?.configured && account.remainingCredits !== null ? (
                <span>
                  <strong>{account.remainingCredits.toLocaleString()}</strong> cr left ·{" "}
                  threads {account.threadCount ?? 0}/{account.concurrency_limit ?? 5}
                </span>
              ) : (
                <span>Offline Demo Ready (Set API Key for Live)</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls={drawerId}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 shadow-2xs transition hover:bg-stone-50"
            >
              <Activity className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
              <span>API Inspector</span>
              {report && (
                <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] text-stone-700">
                  {report.totalEstimatedCredits} cr
                </span>
              )}
            </button>

            {isDemoPreview ? (
              <Link
                href="/"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#140a05] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2a1309]"
              >
                <span>Sign In</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                title={userEmail ? `Signed in as ${userEmail}` : "Sign out"}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {userEmail ? userEmail.split("@")[0] : "Sign Out"}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Search / Audit Control Form */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
          <search aria-label="GEO Citation Audit Controls">
            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                <div className="sm:col-span-2 lg:col-span-4">
                  <label
                    htmlFor={`${baseId}-query`}
                    className="mb-1 block text-xs font-semibold text-stone-700"
                  >
                    Search Prompt / Commercial Query <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id={`${baseId}-query`}
                    name="query"
                    type="text"
                    required
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. best payment gateway for Indian startups"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 placeholder:text-stone-400"
                  />
                </div>

                <div className="lg:col-span-3">
                  <label
                    htmlFor={`${baseId}-target`}
                    className="mb-1 block text-xs font-semibold text-stone-700"
                  >
                    Target Domain
                  </label>
                  <input
                    id={`${baseId}-target`}
                    name="targetDomain"
                    type="text"
                    value={targetDomain}
                    onChange={(e) => setTargetDomain(e.target.value)}
                    placeholder="razorpay.com"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 placeholder:text-stone-400"
                  />
                </div>

                <div className="lg:col-span-3">
                  <label
                    htmlFor={`${baseId}-competitor`}
                    className="mb-1 block text-xs font-semibold text-stone-700"
                  >
                    Rival Domain
                  </label>
                  <input
                    id={`${baseId}-competitor`}
                    name="competitorDomain"
                    type="text"
                    value={competitorDomain}
                    onChange={(e) => setCompetitorDomain(e.target.value)}
                    placeholder="cashfree.com"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 placeholder:text-stone-400"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label
                    htmlFor={`${baseId}-country`}
                    className="mb-1 block text-xs font-semibold text-stone-700"
                  >
                    Region / Country
                  </label>
                  <select
                    id={`${baseId}-country`}
                    name="country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value as SupportedCountry)}
                    className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900"
                  >
                    <option value="in">India (.co.in)</option>
                    <option value="us">US (.com)</option>
                    <option value="uk">UK (.co.uk)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3">
                {/* Curated Stage Presets */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-stone-500">
                    Stage Presets:
                  </span>
                  {STAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePresetClick(preset)}
                      className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        query.toLowerCase() === preset.query.toLowerCase()
                          ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                          : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Mode Switch + Run CTA */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    role="group"
                    aria-label="Execution mode"
                    className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setMode("cached")}
                      aria-pressed={mode === "cached"}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                        mode === "cached"
                          ? "bg-white text-stone-900 shadow-2xs"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <Database className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cached Demo (0 cr)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("live")}
                      aria-pressed={mode === "live"}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                        mode === "live"
                          ? "bg-stone-900 text-white shadow-2xs"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Live Run (~32–37 cr)</span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-800 disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{loading ? "Auditing 4 Surfaces..." : "Run GEO Audit"}</span>
                  </button>
                </div>
              </div>
            </form>
          </search>
        </section>

        {/* Live Status / Error Alert */}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <div>
              <strong>Audit Notice:</strong> {errorMsg}
            </div>
          </div>
        )}

        {report &&
          report.surfacesMeta.some((s) => s.status === "ERROR") && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <div>
                <strong>Partial Upstream Surface Degradation:</strong>{" "}
                {report.surfacesMeta
                  .filter((s) => s.status === "ERROR")
                  .map(
                    (s) =>
                      `${s.endpoint} (HTTP ${s.httpStatus}${s.note ? `: ${s.note}` : ""})`,
                  )
                  .join(" · ")}
              </div>
            </div>
          )}

        {/* Editorial Tab Bar + Active Workspace */}
        {report && (
          <div className="space-y-5">
            <div className="border-b border-stone-200">
              <div
                role="tablist"
                aria-label="ZeroCite Audit Perspectives"
                onKeyDown={handleTabKeyDown}
                className="flex gap-6 overflow-x-auto"
              >
                <button
                  ref={(el) => {
                    tabRefs.current.matrix = el;
                  }}
                  type="button"
                  role="tab"
                  id={`${baseId}-tab-matrix`}
                  aria-selected={activeTab === "matrix"}
                  onClick={() => setActiveTab("matrix")}
                  className={`min-h-[44px] shrink-0 py-2.5 text-sm font-semibold transition ${
                    activeTab === "matrix"
                      ? "text-indigo-800"
                      : "text-stone-500 hover:text-stone-800"
                  }`}
                >
                  1. 4-Surface Matrix &amp; Forums
                </button>

                <button
                  ref={(el) => {
                    tabRefs.current.rival = el;
                  }}
                  type="button"
                  role="tab"
                  id={`${baseId}-tab-rival`}
                  aria-selected={activeTab === "rival"}
                  onClick={() => setActiveTab("rival")}
                  className={`min-h-[44px] shrink-0 py-2.5 text-sm font-semibold transition ${
                    activeTab === "rival"
                      ? "text-indigo-800"
                      : "text-stone-500 hover:text-stone-800"
                  }`}
                >
                  2. Rival Battle &amp; AI Shopping ({report.shoppingOffers.length})
                </button>

                <button
                  ref={(el) => {
                    tabRefs.current.diff = el;
                  }}
                  type="button"
                  role="tab"
                  id={`${baseId}-tab-diff`}
                  aria-selected={activeTab === "diff"}
                  onClick={() => setActiveTab("diff")}
                  className={`min-h-[44px] shrink-0 py-2.5 text-sm font-semibold transition ${
                    activeTab === "diff"
                      ? "text-indigo-800"
                      : "text-stone-500 hover:text-stone-800"
                  }`}
                >
                  3. 6-Signal Diff &amp; Copyable Patch (
                  {report.passageDiff.targetPage?.totalScore ?? 0}/6 &rarr; 6/6)
                </button>
              </div>
            </div>

            <div
              role="tabpanel"
              aria-labelledby={`${baseId}-tab-matrix`}
              hidden={activeTab !== "matrix"}
            >
              <DivergenceTab
                report={report}
                onJumpToDiff={() => setActiveTab("diff")}
              />
            </div>

            <div
              role="tabpanel"
              aria-labelledby={`${baseId}-tab-rival`}
              hidden={activeTab !== "rival"}
            >
              <RivalProductTab report={report} />
            </div>

            <div
              role="tabpanel"
              aria-labelledby={`${baseId}-tab-diff`}
              hidden={activeTab !== "diff"}
            >
              <PassageDiffTab report={report} />
            </div>
          </div>
        )}
      </main>

      <ApiInspectorDrawer
        id={drawerId}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        surfacesMeta={report?.surfacesMeta ?? []}
        totalCredits={report?.totalEstimatedCredits ?? 0}
        savedCredits={totalSavedCredits}
        mode={report?.mode ?? mode}
        sessionLogs={sessionLogs}
      />
    </div>
  );
}
