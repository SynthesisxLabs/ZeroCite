import crypto from "node:crypto";
import { normalizeDomain } from "@/lib/parsers";
import {
  type CollectedFourSurfaces,
  collectFourSurfacesLive,
  scrapeMarkdownPageWithFallback,
} from "@/lib/collector";
import {
  findMatchingDemoSnapshot,
  hydrateSnapshotIntoCollected,
} from "@/lib/snapshots";
import { scorePageMarkdown } from "./diff";
import { buildExportedMarkdownReport } from "./exporter";
import {
  buildDivergenceMatrix,
  buildRivalScorecard,
  mergeShoppingOffers,
  selectTwoScrapeUrls,
} from "./matrix";
import { buildPassageDiffAndPatches } from "./patcher";
import type {
  AuditReportPayload,
  AuditScope,
  PageGeoAnalysis,
  SurfaceExecutionMeta,
} from "./types";

export interface RunAuditPipelineInput {
  query: string;
  auditScope?: AuditScope;
  targetDomain?: string;
  competitorDomain?: string;
  country?: "in" | "us" | "uk" | "gb";
  mode: "cached" | "live";
  forceRefresh?: boolean;
}

export interface RunAuditPipelineResult {
  ok: true;
  report: AuditReportPayload;
}

export interface RunAuditPipelineError {
  ok: false;
  status: number;
  error: string;
}

/**
 * Orchestrates either an offline Snapshot hydration or a Live Scrapingdog
 * 4-surface + 2-URL Markdown scrape pipeline into a complete AuditReportPayload.
 */
export async function executeAuditPipeline(
  input: RunAuditPipelineInput,
): Promise<RunAuditPipelineResult | RunAuditPipelineError> {
  const sessionId = crypto.randomUUID().slice(0, 8);
  let collected: CollectedFourSurfaces;
  let targetMarkdownData: { url: string; content: string; mode: PageGeoAnalysis["scrapeMode"] } | null =
    null;
  let winnerMarkdownData: { url: string; content: string; mode: PageGeoAnalysis["scrapeMode"] } | null =
    null;
  const extraMetas: SurfaceExecutionMeta[] = [];

  const rawTarget =
    input.targetDomain !== undefined ? normalizeDomain(input.targetDomain) : undefined;
  const rawCompetitor =
    input.competitorDomain !== undefined
      ? normalizeDomain(input.competitorDomain)
      : undefined;

  let resolvedTargetInput = rawTarget;
  let resolvedCompetitorInput = rawCompetitor;

  if (input.auditScope === "query") {
    resolvedTargetInput = "";
    resolvedCompetitorInput = "";
  } else if (input.auditScope === "single") {
    resolvedTargetInput = rawTarget || rawCompetitor || (rawTarget === undefined ? undefined : "");
    resolvedCompetitorInput = "";
  } else if (!rawTarget && rawCompetitor) {
    // If only the second domain box was filled, promote it to Single-Site Target audit.
    resolvedTargetInput = rawCompetitor;
    resolvedCompetitorInput = "";
  }

  if (input.mode === "cached") {
    const snapshot = findMatchingDemoSnapshot(input.query, input.country);
    if (!snapshot) {
      return {
        ok: false,
        status: 404,
        error:
          "No offline demo snapshot matches this custom query. Select one of the 3 curated presets or switch to Live Run.",
      };
    }

    collected = hydrateSnapshotIntoCollected(
      snapshot,
      resolvedTargetInput,
      resolvedCompetitorInput,
    );

    if (snapshot.raw.targetMarkdown?.content) {
      targetMarkdownData = {
        url: snapshot.raw.targetMarkdown.url,
        content: snapshot.raw.targetMarkdown.content,
        mode: "snapshot",
      };
      extraMetas.push({
        surface: "scrape_target",
        endpoint: "/scrape (snapshot)",
        status: "OK",
        httpStatus: 200,
        cacheHit: true,
        estimatedCredits: 0,
        latencyMs: 1,
      });
    }

    if (snapshot.raw.winnerMarkdown?.content) {
      winnerMarkdownData = {
        url: snapshot.raw.winnerMarkdown.url,
        content: snapshot.raw.winnerMarkdown.content,
        mode: "snapshot",
      };
      extraMetas.push({
        surface: "scrape_winner",
        endpoint: "/scrape (snapshot)",
        status: "OK",
        httpStatus: 200,
        cacheHit: true,
        estimatedCredits: 0,
        latencyMs: 1,
      });
    }
  } else {
    collected = await collectFourSurfacesLive({
      query: input.query,
      country: input.country,
      targetDomain: resolvedTargetInput,
      competitorDomain: resolvedCompetitorInput,
      sessionId,
      bypassCache: input.forceRefresh,
      includeRaw: true,
    });

    const coreSurfaces = collected.surfacesMeta.filter(
      (s) =>
        s.surface === "google" ||
        s.surface === "ai_mode" ||
        s.surface === "chatgpt",
    );
    const allCoreFailed =
      coreSurfaces.length === 3 &&
      coreSurfaces.every((s) => s.status === "ERROR");

    if (allCoreFailed) {
      const hasUnauthorized = coreSurfaces.some((s) => s.httpStatus === 401);
      const firstNote = coreSurfaces.find((s) => s.note)?.note;
      return {
        ok: false,
        status: hasUnauthorized ? 401 : 502,
        error:
          firstNote ??
          "All live Scrapingdog surfaces failed. Verify SCRAPINGDOG_API_KEY in .env.local or switch to Cached Demo.",
      };
    }
  }

  const { matrix, overlapPercent, topParadoxDomain, topAiWinnerDomain } =
    buildDivergenceMatrix(collected);

  if (input.mode === "live") {
    const { targetUrl, winnerUrl } = selectTwoScrapeUrls(
      collected,
      topParadoxDomain,
      topAiWinnerDomain,
    );

    const [targetScraped, winnerScraped] = await Promise.all([
      targetUrl
        ? scrapeMarkdownPageWithFallback({
            url: targetUrl,
            role: "target",
            sessionId,
            bypassCache: input.forceRefresh,
          })
        : Promise.resolve(null),
      winnerUrl
        ? scrapeMarkdownPageWithFallback({
            url: winnerUrl,
            role: "winner",
            sessionId,
            bypassCache: input.forceRefresh,
          })
        : Promise.resolve(null),
    ]);

    if (targetScraped) {
      extraMetas.push(targetScraped.meta);
      if (targetScraped.markdown) {
        targetMarkdownData = {
          url: targetScraped.url,
          content: targetScraped.markdown,
          mode: targetScraped.scrapeMode,
        };
      }
    }

    if (winnerScraped) {
      extraMetas.push(winnerScraped.meta);
      if (winnerScraped.markdown) {
        winnerMarkdownData = {
          url: winnerScraped.url,
          content: winnerScraped.markdown,
          mode: winnerScraped.scrapeMode,
        };
      }
    }
  }

  const surfacesMeta = [...collected.surfacesMeta, ...extraMetas];

  const targetPage = targetMarkdownData
    ? scorePageMarkdown({
        role: "target",
        url: targetMarkdownData.url,
        markdown: targetMarkdownData.content,
        scrapeMode: targetMarkdownData.mode,
        peopleAlsoAsk: collected.google.peopleAlsoAsk,
      })
    : null;

  const winnerPage = winnerMarkdownData
    ? scorePageMarkdown({
        role: "winner",
        url: winnerMarkdownData.url,
        markdown: winnerMarkdownData.content,
        scrapeMode: winnerMarkdownData.mode,
        peopleAlsoAsk: collected.google.peopleAlsoAsk,
      })
    : null;

  const shoppingOffers = mergeShoppingOffers(collected);
  const rivalScorecard = buildRivalScorecard(
    collected,
    matrix,
    topAiWinnerDomain,
    topParadoxDomain,
  );
  const resolvedScope: AuditScope =
    collected.targetDomain && collected.competitorDomain
      ? "compare"
      : collected.targetDomain
        ? "single"
        : "query";
  const passageDiff = buildPassageDiffAndPatches({
    collected,
    targetPage,
    winnerPage,
    shoppingOffers,
  });

  const totalEstimatedCredits = surfacesMeta.reduce(
    (sum, m) => sum + (!m.cacheHit && m.status === "OK" ? m.estimatedCredits : 0),
    0,
  );
  const totalCacheSavedCredits = surfacesMeta.reduce(
    (sum, m) =>
      sum +
      (m.cacheHit && input.mode === "live" ? m.estimatedCredits : 0),
    0,
  );

  const partialReport: Omit<AuditReportPayload, "exportedMarkdown"> = {
    auditId: sessionId,
    auditScope: resolvedScope,
    mode: input.mode,
    query: collected.query,
    country: collected.country,
    targetDomain: collected.targetDomain || undefined,
    competitorDomain: collected.competitorDomain || undefined,
    generatedAt: Date.now(),
    overlapPercent,
    topParadoxDomain,
    topAiWinnerDomain,
    matrix,
    forums: collected.google.discussionAndForums,
    peopleAlsoAsk: collected.google.peopleAlsoAsk,
    shoppingOffers,
    rivalScorecard,
    aiOverviewAnswer: collected.aiOverview.answerText,
    aiModeAnswer: collected.aiMode.answerText,
    chatGptAnswer: collected.chatGpt.assistantMarkdown,
    preview: {
      organicResults: collected.google.organicResults.slice(0, 10),
      aiOverviewRefs: collected.aiOverview.references,
      aiModeRefs: collected.aiMode.references,
      chatGptMatches: collected.chatGpt.mentions.map((m) => ({
        domain: m.domain,
        matchType: m.matchedBy,
        matchedTerm: m.matchedTerm,
      })),
    },
    rawPayloads: {
      google: collected.rawPayloads?.google ?? null,
      aiOverview: collected.rawPayloads?.aiOverview ?? null,
      aiMode: collected.rawPayloads?.aiMode ?? null,
      chatGpt: collected.rawPayloads?.chatGpt ?? null,
      targetMarkdown: targetMarkdownData
        ? { url: targetMarkdownData.url, content: targetMarkdownData.content }
        : null,
      winnerMarkdown: winnerMarkdownData
        ? { url: winnerMarkdownData.url, content: winnerMarkdownData.content }
        : null,
    },
    passageDiff,
    surfacesMeta,
    totalEstimatedCredits,
    totalCacheSavedCredits,
  };

  return {
    ok: true,
    report: {
      ...partialReport,
      exportedMarkdown: buildExportedMarkdownReport(partialReport),
    },
  };
}
