"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AuditReportPayload,
  AuditScope,
  SupportedCountry,
} from "@/lib/geo/types";
import type { SanitizedAccountTelemetry } from "@/lib/scrapingdog/types";

export type ActiveLens = "diagnosis" | "preview" | "raw";
export type PreviewSurface = "google" | "ai_mode" | "chatgpt";
export type AuditStage =
  | "idle"
  | "auditing"
  | "syncing_telemetry"
  | "completing";

export interface PresetDefinition {
  id: string;
  label: string;
  query: string;
  targetDomain: string;
  competitorDomain: string;
  country: SupportedCountry;
}

export const STAGE_PRESETS: PresetDefinition[] = [
  {
    id: "saas-in",
    label: "1. Payment Gateways (IN)",
    query: "best payment gateway for Indian startups",
    targetDomain: "razorpay.com",
    competitorDomain: "cashfree.com",
    country: "in",
  },
  {
    id: "product-in",
    label: "2. Whey Protein < ₹3,000",
    query: "best whey protein under 3000 in India",
    targetDomain: "muscleblaze.com",
    competitorDomain: "avvatarindia.com",
    country: "in",
  },
  {
    id: "api-us",
    label: "3. Web Scraping API",
    query: "best web scraping API for AI agents",
    targetDomain: "scrapingdog.com",
    competitorDomain: "brightdata.com",
    country: "us",
  },
];

export interface SessionTelemetryLog {
  id: number;
  endpoint: string;
  cache_hit: number;
  estimated_credits: number;
  latency_ms: number;
  status_code: number;
  created_at: number;
}

export interface UseAuditWorkbenchOptions {
  initialReport: AuditReportPayload | null;
  initialAccount: SanitizedAccountTelemetry | null;
  initialLogs: SessionTelemetryLog[];
  initialSavedCredits: number;
}

export function useAuditWorkbench({
  initialReport,
  initialAccount,
  initialLogs,
  initialSavedCredits,
}: UseAuditWorkbenchOptions) {
  const [query, setQuery] = useState(STAGE_PRESETS[0].query);
  const [auditScope, setAuditScope] = useState<AuditScope>(
    initialReport?.auditScope ?? "compare",
  );
  const [targetDomain, setTargetDomain] = useState(STAGE_PRESETS[0].targetDomain);
  const [competitorDomain, setCompetitorDomain] = useState(
    STAGE_PRESETS[0].competitorDomain,
  );
  const [country, setCountry] = useState<SupportedCountry>(
    STAGE_PRESETS[0].country,
  );
  const [mode, setMode] = useState<"cached" | "live">("cached");
  const [forceRefresh, setForceRefresh] = useState(false);

  const [activeLens, setActiveLens] = useState<ActiveLens>("diagnosis");
  const [previewSurface, setPreviewSurface] =
    useState<PreviewSurface>("ai_mode");

  const [loading, setLoading] = useState(false);
  const [auditStage, setAuditStage] = useState<AuditStage>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [report, setReport] = useState<AuditReportPayload | null>(initialReport);
  const [account, setAccount] = useState<SanitizedAccountTelemetry | null>(
    initialAccount,
  );
  const [sessionLogs, setSessionLogs] =
    useState<SessionTelemetryLog[]>(initialLogs);
  const [totalSavedCredits, setTotalSavedCredits] =
    useState(initialSavedCredits);

  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const handoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (handoffTimerRef.current) clearTimeout(handoffTimerRef.current);
    };
  }, []);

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
          logs: SessionTelemetryLog[];
          totalCreditsSavedByCache: number;
        };
        setSessionLogs(telData.logs ?? []);
        setTotalSavedCredits(telData.totalCreditsSavedByCache ?? 0);
      }
    } catch {
      // Non-fatal HUD poll error
    }
  }, []);

  const cancelAudit = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (handoffTimerRef.current) {
      clearTimeout(handoffTimerRef.current);
      handoffTimerRef.current = null;
    }
    requestSeqRef.current += 1;
    setAuditStage("idle");
    setLoading(false);
  }, []);

  const executeAudit = useCallback(
    async (override?: {
      query?: string;
      auditScope?: AuditScope;
      targetDomain?: string;
      competitorDomain?: string;
      country?: SupportedCountry;
      mode?: "cached" | "live";
      forceRefresh?: boolean;
    }) => {
      const nextQuery = (override?.query ?? query).trim();
      if (!nextQuery) {
        setErrorMsg("Enter a search prompt to run an audit.");
        setErrorCode(400);
        return;
      }

      abortRef.current?.abort();
      if (handoffTimerRef.current) {
        clearTimeout(handoffTimerRef.current);
        handoffTimerRef.current = null;
      }
      const controller = new AbortController();
      abortRef.current = controller;
      const reqId = ++requestSeqRef.current;

      const requestedScope = override?.auditScope ?? auditScope;
      const candidateTarget = (override?.targetDomain ?? targetDomain).trim();
      const candidateCompetitor = (
        override?.competitorDomain ?? competitorDomain
      ).trim();

      let sentScope: AuditScope = requestedScope;
      let sentTarget = "";
      let sentCompetitor = "";

      if (requestedScope === "query") {
        sentScope = "query";
      } else if (requestedScope === "single") {
        const solo = candidateTarget || candidateCompetitor;
        if (!solo) {
          sentScope = "query";
        } else {
          sentScope = "single";
          sentTarget = solo;
        }
      } else {
        if (!candidateTarget && !candidateCompetitor) {
          sentScope = "query";
        } else if (!candidateCompetitor || !candidateTarget) {
          sentScope = "single";
          sentTarget = candidateTarget || candidateCompetitor;
        } else {
          sentScope = "compare";
          sentTarget = candidateTarget;
          sentCompetitor = candidateCompetitor;
        }
      }

      const matchesCuratedPreset = STAGE_PRESETS.some(
        (p) => p.query.trim().toLowerCase() === nextQuery.toLowerCase(),
      );
      const requestedMode = override?.mode ?? mode;
      const nextMode =
        requestedMode === "cached" &&
        !override?.mode &&
        !matchesCuratedPreset &&
        Boolean(account?.configured)
          ? "live"
          : requestedMode;
      if (nextMode !== mode && !override?.mode) {
        setMode(nextMode);
      }
      const payload = {
        query: nextQuery,
        auditScope: sentScope,
        targetDomain: sentTarget,
        competitorDomain: sentCompetitor,
        country: override?.country ?? country,
        mode: nextMode,
        forceRefresh:
          nextMode === "live" ? (override?.forceRefresh ?? forceRefresh) : false,
      };

      setLoading(true);
      setAuditStage("auditing");
      setErrorMsg(null);
      setErrorCode(null);

      try {
        const res = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        const data = (await res.json()) as AuditReportPayload & {
          error?: string;
        };

        if (reqId !== requestSeqRef.current) return;

        if (!res.ok) {
          setErrorCode(res.status);
          setErrorMsg(data.error ?? `Audit failed with HTTP ${res.status}.`);
          setAuditStage("idle");
          setLoading(false);
          return;
        }

        setReport(data);
        setAuditStage("idle");
        setLoading(false);
        void refreshTelemetry(nextMode === "live");
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (reqId !== requestSeqRef.current) return;
        setErrorCode(500);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Network failure calling /api/audit.",
        );
        setAuditStage("idle");
        setLoading(false);
      } finally {
        if (reqId === requestSeqRef.current && abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [
      query,
      auditScope,
      targetDomain,
      competitorDomain,
      country,
      mode,
      forceRefresh,
      account?.configured,
      refreshTelemetry,
    ],
  );

  const switchAuditScope = useCallback(
    (nextScope: AuditScope) => {
      setAuditScope(nextScope);
      if (
        mode === "cached" &&
        report?.mode === "cached" &&
        query.trim().toLowerCase() === report.query.trim().toLowerCase()
      ) {
        void executeAudit({
          query: query.trim(),
          auditScope: nextScope,
          targetDomain,
          competitorDomain,
          country,
          mode: "cached",
        });
      }
    },
    [
      mode,
      report?.mode,
      report?.query,
      query,
      targetDomain,
      competitorDomain,
      country,
      executeAudit,
    ],
  );

  const selectPreset = useCallback(
    (preset: PresetDefinition, overrideMode?: "cached" | "live") => {
      const targetMode = overrideMode ?? mode;
      setQuery(preset.query);
      setTargetDomain(preset.targetDomain);
      setCompetitorDomain(preset.competitorDomain);
      setCountry(preset.country);
      if (overrideMode) setMode(overrideMode);
      void executeAudit({
        query: preset.query,
        auditScope,
        targetDomain: preset.targetDomain,
        competitorDomain: preset.competitorDomain,
        country: preset.country,
        mode: targetMode,
      });
    },
    [auditScope, mode, executeAudit],
  );

  const jumpToPreview = useCallback(
    (surface: PreviewSurface | "ai_overview" = "ai_mode") => {
      if (surface === "ai_overview") {
        setPreviewSurface("google");
        setActiveLens("preview");
        requestAnimationFrame(() => {
          document
            .getElementById("inline-ai-overview")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        return;
      }
      setPreviewSurface(surface);
      setActiveLens("preview");
    },
    [],
  );

  const jumpToPatchFix = useCallback(() => {
    setActiveLens("diagnosis");
    requestAnimationFrame(() => {
      const el = document.getElementById("passage-diff");
      el?.scrollIntoView({ behavior: "auto", block: "start" });
    });
  }, []);

  return {
    query,
    setQuery,
    auditScope,
    setAuditScope,
    switchAuditScope,
    targetDomain,
    setTargetDomain,
    competitorDomain,
    setCompetitorDomain,
    country,
    setCountry,
    mode,
    setMode,
    forceRefresh,
    setForceRefresh,
    activeLens,
    setActiveLens,
    previewSurface,
    setPreviewSurface,
    loading,
    auditStage,
    errorMsg,
    errorCode,
    report,
    account,
    sessionLogs,
    totalSavedCredits,
    executeAudit,
    cancelAudit,
    selectPreset,
    jumpToPreview,
    jumpToPatchFix,
  };
}
