"use client";

import { useId, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, Cloud, LogOut } from "lucide-react";
import { ZeroCiteMark } from "@/components/ui/zerocite-mark";
import { CloudHubDrawer, type CloudHubTab } from "./cloud-hub-drawer";
import {
  STAGE_PRESETS,
  useAuditWorkbench,
  type SessionTelemetryLog,
} from "@/hooks/use-audit-workbench";
import type { AuditReportPayload } from "@/lib/geo/types";
import type { SanitizedAccountTelemetry } from "@/lib/scrapingdog/types";
import { AuditLoadingState } from "./audit-loading-state";
import { CommandBar } from "./command-bar";
import { DiagnosisLens } from "./diagnosis-lens";
import { LensBar } from "./lens-bar";
import { PreviewLens } from "./preview-lens";
import { RawTelemetryLens } from "./raw-telemetry-lens";

interface CiteDiffWorkbenchProps {
  initialReport: AuditReportPayload | null;
  initialAccount: SanitizedAccountTelemetry | null;
  initialLogs: SessionTelemetryLog[];
  initialSavedCredits: number;
  /** Email of the signed-in user, or null for demo/unauthenticated sessions. */
  userEmail?: string | null;
  /** True when rendered at /audit?demo=1 without a real Supabase session. */
  isDemoPreview?: boolean;
}

export function CiteDiffWorkbench({
  initialReport,
  initialAccount,
  initialLogs,
  initialSavedCredits,
  userEmail,
  isDemoPreview,
}: CiteDiffWorkbenchProps) {
  const baseId = useId();
  const pathname = usePathname();
  const router = useRouter();
  const [cloudOpen, setCloudOpen] = useState(false);
  const [cloudTab, setCloudTab] = useState<CloudHubTab>("workspaces");
  const loginHref = `/login?next=${encodeURIComponent(pathname || "/audit")}`;

  async function handleSignOut() {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {
      // best-effort
    }
    router.push("/");
    router.refresh();
  }
  const wb = useAuditWorkbench({
    initialReport,
    initialAccount,
    initialLogs,
    initialSavedCredits,
  });

  const partialErrors =
    wb.report?.surfacesMeta.filter((s) => s.status === "ERROR") ?? [];

  return (
    <div className="min-h-screen bg-[#fafafa] text-[#18181b]">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to audit workspace
      </a>

      {/* Sticky Editorial Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[#e4e4e7] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg transition hover:opacity-80"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#140a05]">
              <ZeroCiteMark className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-[#18181b]">
                <span className="zerocite-gradient-text">ZeroCite</span>
              </h1>
              <span className="hidden rounded-md border border-[#e4e4e7] bg-[#fafafa] px-2 py-0.5 text-[11px] font-medium text-[#52525b] sm:inline-block">
                Open-Source GEO Citation Debugger
              </span>
            </div>
          </Link>

          <div
            className="inline-flex items-center gap-2 rounded-full border border-[#e4e4e7] bg-[#fafafa] px-3 py-1 font-mono text-[11px] text-[#52525b] tabular-nums"
            title="Live Scrapingdog account credit & thread concurrency telemetry"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                wb.account?.configured ? "bg-[#047857]" : "bg-[#b45309]"
              }`}
              aria-hidden="true"
            />
            {wb.account?.configured && wb.account.remainingCredits !== null ? (
              <span>
                <strong className="text-[#18181b]">
                  {wb.account.remainingCredits.toLocaleString()}
                </strong>{" "}
                cr left · threads {wb.account.threadCount ?? 0}/
                {wb.account.concurrency_limit ?? 5}
              </span>
            ) : (
              <span>Offline Demo Ready (Set API Key for Live)</span>
            )}
          </div>

          {/* Auth & Cloud Hub Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCloudTab("workspaces");
                setCloudOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4e7] bg-[#fafafa] px-3 py-1.5 text-xs font-semibold text-[#18181b] hover:bg-[#f4f4f5]"
            >
              <Cloud className="h-3.5 w-3.5 text-[#ff5b14]" aria-hidden="true" />
              <span>Cloud Hub</span>
            </button>

            {isDemoPreview || !userEmail ? (
              <Link
                href={loginHref}
                className="rounded-lg border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-semibold text-[#18181b] hover:bg-[#f4f4f5]"
              >
                Sign In
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <span className="hidden max-w-[140px] truncate font-mono text-[11px] text-[#52525b] sm:block">
                  {userEmail}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4e7] bg-white px-3 py-1.5 text-xs font-semibold text-[#18181b] hover:bg-[#f4f4f5]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6"
      >
        {/* Print-only Header */}
        {wb.report && (
          <div className="hidden border-b border-[#e4e4e7] pb-3 print:block">
            <h1 className="text-lg font-semibold text-[#18181b]">
              <span className="zerocite-gradient-text">ZeroCite</span> GEO Audit Report — &ldquo;{wb.report.query}&rdquo;
            </h1>
            <p className="mt-0.5 font-mono text-xs text-[#52525b]">
              Region: {wb.report.country.toUpperCase()} · Target:{" "}
              {wb.report.targetDomain ?? "N/A"} · Rival:{" "}
              {wb.report.competitorDomain ?? "N/A"} · Overlap:{" "}
              {wb.report.overlapPercent}%
            </p>
          </div>
        )}

        <CommandBar
          query={wb.query}
          onQueryChange={wb.setQuery}
          targetDomain={wb.targetDomain}
          onTargetDomainChange={wb.setTargetDomain}
          competitorDomain={wb.competitorDomain}
          onCompetitorDomainChange={wb.setCompetitorDomain}
          country={wb.country}
          onCountryChange={wb.setCountry}
          mode={wb.mode}
          onModeChange={wb.setMode}
          forceRefresh={wb.forceRefresh}
          onForceRefreshChange={wb.setForceRefresh}
          loading={wb.loading}
          onSubmit={() => void wb.executeAudit()}
          onCancel={wb.cancelAudit}
          onSelectPreset={(preset) => wb.selectPreset(preset)}
        />

        <LensBar
          baseId={baseId}
          activeLens={wb.activeLens}
          onChangeLens={wb.setActiveLens}
          loading={wb.loading}
          errorMsg={wb.errorMsg}
          report={wb.report}
        />

        {/* Live Honest Centered Step-by-Step Progress while running */}
        {wb.loading && (
          <AuditLoadingState
            query={wb.query}
            country={wb.country}
            mode={wb.mode}
            auditStage={wb.auditStage}
            activeLens={wb.activeLens}
            previewSurface={wb.previewSurface}
            surfacesMeta={wb.report?.surfacesMeta}
            onCancel={wb.cancelAudit}
          />
        )}

        {/* Total / Actionable Error Recovery Alert */}
        {wb.errorMsg && (
          <div
            role="alert"
            className="no-print flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-[#fff1f2] p-4 text-xs text-[#be123c] sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <strong>Audit Notice:</strong> {wb.errorMsg}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {wb.errorCode === 404 && wb.mode === "cached" && (
                <button
                  type="button"
                  onClick={() => {
                    wb.setMode("live");
                    void wb.executeAudit({ mode: "live" });
                  }}
                  className="rounded-lg bg-[#18181b] px-3 py-1.5 font-semibold text-white hover:bg-zinc-800"
                >
                  Run Live (~32–37 cr)
                </button>
              )}
              {wb.errorCode === 402 && (
                <button
                  type="button"
                  onClick={() => {
                    setCloudTab("billing");
                    setCloudOpen(true);
                  }}
                  className="rounded-lg bg-[#ff5b14] px-3 py-1.5 font-semibold text-white hover:bg-[#ff7a2e]"
                >
                  Upgrade to Pro (₹1,999/mo) →
                </button>
              )}
              {wb.errorCode === 401 && (
                <>
                  <Link
                    href={loginHref}
                    className="rounded-lg bg-[#18181b] px-3 py-1.5 font-semibold text-white hover:bg-zinc-800"
                  >
                    Sign In →
                  </Link>
                  <button
                    type="button"
                    onClick={() => wb.selectPreset(STAGE_PRESETS[0], "cached")}
                    className="rounded-lg border border-[#e4e4e7] bg-white px-3 py-1.5 font-semibold text-[#18181b] hover:bg-[#f4f4f5]"
                  >
                    Switch to Cached Demo
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Partial Surface Degradation Banner */}
        {!wb.loading && partialErrors.length > 0 && (
          <div
            role="status"
            className="no-print flex items-start gap-2 rounded-xl border border-amber-200 bg-[#fffbeb] px-4 py-3 text-xs text-[#b45309]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <strong>Partial Upstream Degradation:</strong>{" "}
              {partialErrors
                .map(
                  (s) =>
                    `${s.endpoint} (HTTP ${s.httpStatus}${s.note ? `: ${s.note}` : ""})`,
                )
                .join(" · ")}
            </div>
          </div>
        )}

        {/* Empty State (if initialReport is null and not loading) */}
        {!wb.loading && !wb.report && (
          <section className="rounded-xl border border-[#e4e4e7] bg-white p-8 text-center">
            <h2 className="text-sm font-semibold text-[#18181b]">
              Start a GEO Citation Audit
            </h2>
            <p className="mt-1 text-xs text-[#52525b]">
              Select one of the offline demo presets below or enter a custom prompt
              in Live Run mode.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {STAGE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => wb.selectPreset(preset, "cached")}
                  className="rounded-lg border border-[#e4e4e7] bg-[#fafafa] px-3 py-1.5 text-xs font-medium text-[#18181b] hover:bg-[#f4f4f5]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Active Lens Views */}
        {!wb.loading && wb.report && (
          <>
            <div
              role="tabpanel"
              id={`${baseId}-panel-diagnosis`}
              aria-labelledby={`${baseId}-tab-diagnosis`}
              hidden={wb.activeLens !== "diagnosis"}
            >
              <DiagnosisLens
                report={wb.report}
                onJumpToPreview={wb.jumpToPreview}
                onJumpToPatchFix={wb.jumpToPatchFix}
              />
            </div>

            <div
              role="tabpanel"
              id={`${baseId}-panel-preview`}
              aria-labelledby={`${baseId}-tab-preview`}
              hidden={wb.activeLens !== "preview"}
            >
              <PreviewLens
                report={wb.report}
                surface={wb.previewSurface}
                onChangeSurface={wb.setPreviewSurface}
                onJumpToFix={wb.jumpToPatchFix}
              />
            </div>

            <div
              role="tabpanel"
              id={`${baseId}-panel-raw`}
              aria-labelledby={`${baseId}-tab-raw`}
              hidden={wb.activeLens !== "raw"}
            >
              <RawTelemetryLens
                active={wb.activeLens === "raw"}
                report={wb.report}
                sessionLogs={wb.sessionLogs}
                savedCredits={wb.totalSavedCredits}
              />
            </div>
          </>
        )}
      </main>

      <CloudHubDrawer
        open={cloudOpen}
        activeTab={cloudTab}
        onChangeTab={setCloudTab}
        onClose={() => setCloudOpen(false)}
        userEmail={userEmail}
        loginHref={loginHref}
        currentAuditParams={{
          query: wb.query,
          targetDomain: wb.targetDomain,
          competitorDomain: wb.competitorDomain,
          country: wb.country,
        }}
      />
    </div>
  );
}
