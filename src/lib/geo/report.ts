import crypto from "node:crypto";
import { normalizeDomain } from "@/lib/parsers";
import {
  type CollectedFourSurfaces,
  collectFourSurfacesLive,
  type ScrapedPageResult,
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
  enrichMatrixQuantitativeMetrics,
  mergeShoppingOffers,
  selectRivalScrapeUrl,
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
  let rivalMarkdownData: { url: string; content: string; mode: PageGeoAnalysis["scrapeMode"] } | null =
    null;
  let winnerMarkdownData: { url: string; content: string; mode: PageGeoAnalysis["scrapeMode"] } | null =
    null;
  let targetScrapeError: string | null = null;
  let rivalScrapeError: string | null = null;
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
    const speculativeScrapes = new Map<string, Promise<ScrapedPageResult | null>>();
    const getOrStartScrape = (url: string, role: "target" | "winner" | "rival") => {
      if (!url) return Promise.resolve(null);
      const cacheKey = url;
      const existing = speculativeScrapes.get(cacheKey);
      if (existing) return existing;
      const promise = scrapeMarkdownPageWithFallback({
        url,
        role,
        sessionId,
        bypassCache: input.forceRefresh,
        allowDirectFallback: true,
      });
      speculativeScrapes.set(cacheKey, promise);
      return promise;
    };

    collected = await collectFourSurfacesLive({
      query: input.query,
      country: input.country,
      targetDomain: resolvedTargetInput,
      competitorDomain: resolvedCompetitorInput,
      sessionId,
      bypassCache: input.forceRefresh,
      includeRaw: true,
      onSearchSurfacesReady: (partial) => {
        const provisional = buildDivergenceMatrix(partial);
        const { targetUrl, winnerUrl } = selectTwoScrapeUrls(
          partial,
          provisional.topParadoxDomain,
          provisional.topAiWinnerDomain,
        );
        const rivalUrl = selectRivalScrapeUrl(partial);
        if (targetUrl) void getOrStartScrape(targetUrl, "target");
        if (winnerUrl) void getOrStartScrape(winnerUrl, "winner");
        if (rivalUrl && rivalUrl !== targetUrl && rivalUrl !== winnerUrl) {
          void getOrStartScrape(rivalUrl, "rival");
        }
      },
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

    const {
      matrix: rawMatrix,
      overlapPercent,
      topParadoxDomain: rawParadox,
      topAiWinnerDomain: rawWinner,
    } = buildDivergenceMatrix(collected);
    const matrix = enrichMatrixQuantitativeMetrics(collected, rawMatrix);
    const topParadoxDomain = rawParadox
      ? (matrix.find((r) => r.domain === rawParadox.domain) ?? rawParadox)
      : null;
    const topAiWinnerDomain = rawWinner
      ? (matrix.find((r) => r.domain === rawWinner.domain) ?? rawWinner)
      : null;

    const { targetUrl, winnerUrl } = selectTwoScrapeUrls(
      collected,
      topParadoxDomain,
      topAiWinnerDomain,
    );
    const rivalUrl = selectRivalScrapeUrl(collected);

    const [targetScraped, winnerScraped, rivalScraped] = await Promise.all([
      targetUrl ? getOrStartScrape(targetUrl, "target") : Promise.resolve(null),
      winnerUrl ? getOrStartScrape(winnerUrl, "winner") : Promise.resolve(null),
      rivalUrl && rivalUrl !== targetUrl
        ? rivalUrl === winnerUrl
          ? Promise.resolve(null)
          : getOrStartScrape(rivalUrl, "rival")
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
      } else if (targetScraped.meta.status === "ERROR") {
        targetScrapeError =
          targetScraped.meta.note ??
          `Scrape failed (HTTP ${targetScraped.meta.httpStatus}) for ${targetUrl}`;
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

    const effectiveRivalScraped =
      rivalUrl && rivalUrl === winnerUrl ? winnerScraped : rivalScraped;
    if (rivalScraped) {
      extraMetas.push(rivalScraped.meta);
    }
    if (effectiveRivalScraped) {
      if (effectiveRivalScraped.markdown) {
        rivalMarkdownData = {
          url: effectiveRivalScraped.url,
          content: effectiveRivalScraped.markdown,
          mode: effectiveRivalScraped.scrapeMode,
        };
      } else if (effectiveRivalScraped.meta.status === "ERROR") {
        rivalScrapeError =
          effectiveRivalScraped.meta.note ??
          `Scrape failed (HTTP ${effectiveRivalScraped.meta.httpStatus}) for ${rivalUrl}`;
      }
    }

    return buildFinalAuditResponse({
      sessionId,
      input,
      collected,
      matrix,
      overlapPercent,
      topParadoxDomain,
      topAiWinnerDomain,
      targetMarkdownData,
      rivalMarkdownData,
      winnerMarkdownData,
      targetScrapeError,
      rivalScrapeError,
      extraMetas,
    });
  }

  const {
    matrix: rawMatrix,
    overlapPercent,
    topParadoxDomain: rawParadox,
    topAiWinnerDomain: rawWinner,
  } = buildDivergenceMatrix(collected);
  const matrix = enrichMatrixQuantitativeMetrics(collected, rawMatrix);
  const topParadoxDomain = rawParadox
    ? (matrix.find((r) => r.domain === rawParadox.domain) ?? rawParadox)
    : null;
  const topAiWinnerDomain = rawWinner
    ? (matrix.find((r) => r.domain === rawWinner.domain) ?? rawWinner)
    : null;

  return buildFinalAuditResponse({
    sessionId,
    input,
    collected,
    matrix,
    overlapPercent,
    topParadoxDomain,
    topAiWinnerDomain,
    targetMarkdownData,
    rivalMarkdownData: null,
    winnerMarkdownData,
    targetScrapeError: null,
    rivalScrapeError: null,
    extraMetas,
  });
}

function buildFinalAuditResponse(params: {
  sessionId: string;
  input: RunAuditPipelineInput;
  collected: CollectedFourSurfaces;
  matrix: ReturnType<typeof buildDivergenceMatrix>["matrix"];
  overlapPercent: number;
  topParadoxDomain: ReturnType<typeof buildDivergenceMatrix>["topParadoxDomain"];
  topAiWinnerDomain: ReturnType<typeof buildDivergenceMatrix>["topAiWinnerDomain"];
  targetMarkdownData: { url: string; content: string; mode: PageGeoAnalysis["scrapeMode"] } | null;
  rivalMarkdownData?: { url: string; content: string; mode: PageGeoAnalysis["scrapeMode"] } | null;
  winnerMarkdownData: { url: string; content: string; mode: PageGeoAnalysis["scrapeMode"] } | null;
  targetScrapeError?: string | null;
  rivalScrapeError?: string | null;
  extraMetas: SurfaceExecutionMeta[];
}): RunAuditPipelineResult {
  const {
    sessionId,
    input,
    collected,
    matrix,
    overlapPercent,
    topParadoxDomain,
    topAiWinnerDomain,
    targetMarkdownData,
    rivalMarkdownData,
    winnerMarkdownData,
    targetScrapeError,
    rivalScrapeError,
    extraMetas,
  } = params;

  const surfacesMeta = [...collected.surfacesMeta, ...extraMetas];

  const targetPage = targetMarkdownData
    ? scorePageMarkdown({
        role: "target",
        url: targetMarkdownData.url,
        markdown: targetMarkdownData.content,
        scrapeMode: targetMarkdownData.mode,
        peopleAlsoAsk: collected.google.peopleAlsoAsk,
        query: collected.query,
      })
    : null;

  const rivalPage = rivalMarkdownData
    ? scorePageMarkdown({
        role: "rival",
        url: rivalMarkdownData.url,
        markdown: rivalMarkdownData.content,
        scrapeMode: rivalMarkdownData.mode,
        peopleAlsoAsk: collected.google.peopleAlsoAsk,
        query: collected.query,
      })
    : null;

  const winnerPage = winnerMarkdownData
    ? scorePageMarkdown({
        role: "winner",
        url: winnerMarkdownData.url,
        markdown: winnerMarkdownData.content,
        scrapeMode: winnerMarkdownData.mode,
        peopleAlsoAsk: collected.google.peopleAlsoAsk,
        query: collected.query,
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
  const baseDiff = buildPassageDiffAndPatches({
    collected,
    targetPage,
    winnerPage,
    shoppingOffers,
    rawTargetMarkdown: targetMarkdownData?.content,
  });
  const passageDiff = {
    ...baseDiff,
    rivalPage,
  };

  const targetMatrixRow =
    (collected.targetDomain
      ? matrix.find((r) => r.domain === collected.targetDomain)
      : undefined) ??
    topParadoxDomain ??
    matrix[0];
  const rivalMatrixRow = rivalScorecard
    ? matrix.find((r) => r.domain === rivalScorecard.competitorDomain)
    : topAiWinnerDomain;
  const winnerMatrixRow = topAiWinnerDomain ?? matrix[0];

  const chatMentions = collected.chatGpt.mentions;
  const positiveMentions = chatMentions.filter(
    (m) => m.sentiment === "positive",
  ).length;
  const positiveMentionRatio =
    chatMentions.length > 0
      ? Math.round((positiveMentions / chatMentions.length) * 100) / 100
      : 0;

  const quantitativeMetrics = {
    targetCiteScore: targetPage?.citeScore ?? null,
    rivalCiteScore: rivalPage?.citeScore ?? null,
    winnerCiteScore: winnerPage?.citeScore ?? null,
    simulatedCiteScore: passageDiff.simulatedAfterCiteScore ?? null,
    targetScrapeError: targetScrapeError ?? null,
    rivalScrapeError: rivalScrapeError ?? null,
    targetPawcPercent: targetMatrixRow?.pawcShare ?? 0,
    rivalPawcPercent: rivalMatrixRow?.pawcShare ?? 0,
    winnerPawcPercent: winnerMatrixRow?.pawcShare ?? 0,
    targetMrr: targetMatrixRow?.mrr ?? 0,
    rivalMrr: rivalMatrixRow?.mrr ?? 0,
    winnerMrr: winnerMatrixRow?.mrr ?? 0,
    positiveMentionRatio,
  };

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
    answerBox: collected.google.answerBox ?? null,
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
      rivalMarkdown: rivalMarkdownData
        ? { url: rivalMarkdownData.url, content: rivalMarkdownData.content }
        : null,
      winnerMarkdown: winnerMarkdownData
        ? { url: winnerMarkdownData.url, content: winnerMarkdownData.content }
        : null,
    },
    passageDiff,
    quantitativeMetrics,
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
