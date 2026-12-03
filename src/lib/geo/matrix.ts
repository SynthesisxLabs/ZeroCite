import type { CollectedFourSurfaces } from "@/lib/collector";
import { brandStemFromDomain, normalizeDomain } from "@/lib/parsers";
import type {
  DomainMatrixRow,
  RivalScorecard,
  ShoppingOfferItem,
} from "./types";

const FORUM_HOSTS = new Set([
  "reddit.com",
  "quora.com",
  "news.ycombinator.com",
  "stackexchange.com",
  "stackoverflow.com",
  "medium.com",
  "dev.to",
]);

/**
 * Builds the unified 4-Surface Divergence Matrix across Google Organic,
 * Google AI Overview, Google AI Mode, and ChatGPT.
 */
export function buildDivergenceMatrix(collected: CollectedFourSurfaces): {
  matrix: DomainMatrixRow[];
  overlapPercent: number;
  topParadoxDomain: DomainMatrixRow | null;
  topAiWinnerDomain: DomainMatrixRow | null;
} {
  const domainMap = new Map<string, DomainMatrixRow>();

  const ensureRow = (rawDomain: string): DomainMatrixRow | null => {
    const domain = normalizeDomain(rawDomain);
    if (!domain) return null;
    const existing = domainMap.get(domain);
    if (existing) return existing;

    const row: DomainMatrixRow = {
      domain,
      organicRank: null,
      organicUrl: null,
      organicTitle: null,
      aiOverviewCited: false,
      aiOverviewIndexes: [],
      aiOverviewUrls: [],
      aiModeCited: false,
      aiModeIndexes: [],
      aiModeUrls: [],
      chatGptMentioned: false,
      chatGptMatchType: null,
      aiSurfaceCount: 0,
      isForumHijacker: FORUM_HOSTS.has(domain),
      statusTag: "ORGANIC_ONLY",
    };
    domainMap.set(domain, row);
    return row;
  };

  if (collected.targetDomain) ensureRow(collected.targetDomain);
  if (collected.competitorDomain) ensureRow(collected.competitorDomain);

  for (const item of collected.google.organicResults) {
    const row = ensureRow(item.domain);
    if (!row) continue;
    if (row.organicRank === null || item.rank < row.organicRank) {
      row.organicRank = item.rank;
      row.organicUrl = item.link;
      row.organicTitle = item.title;
    }
  }

  for (const forum of collected.google.discussionAndForums) {
    const row = ensureRow(forum.domain);
    if (!row) continue;
    row.isForumHijacker = true;
    if (!row.organicUrl) row.organicUrl = forum.link;
  }

  for (const ref of collected.aiOverview.references) {
    const row = ensureRow(ref.domain);
    if (!row) continue;
    row.aiOverviewCited = true;
    if (!row.aiOverviewIndexes.includes(ref.index)) {
      row.aiOverviewIndexes.push(ref.index);
    }
    if (!row.aiOverviewUrls.includes(ref.link)) {
      row.aiOverviewUrls.push(ref.link);
    }
  }

  for (const ref of collected.aiMode.references) {
    const row = ensureRow(ref.domain);
    if (!row) continue;
    row.aiModeCited = true;
    if (!row.aiModeIndexes.includes(ref.index)) {
      row.aiModeIndexes.push(ref.index);
    }
    if (!row.aiModeUrls.includes(ref.link)) {
      row.aiModeUrls.push(ref.link);
    }
  }

  for (const mention of collected.chatGpt.mentions) {
    const row = ensureRow(mention.domain);
    if (!row) continue;
    row.chatGptMentioned = true;
    row.chatGptMatchType =
      row.chatGptMatchType === "url" ? "url" : mention.matchedBy;
  }

  const rows = Array.from(domainMap.values()).map((row) => {
    const aiCount =
      (row.aiOverviewCited ? 1 : 0) +
      (row.aiModeCited ? 1 : 0) +
      (row.chatGptMentioned ? 1 : 0);
    row.aiSurfaceCount = aiCount;

    if (row.isForumHijacker && (aiCount > 0 || row.organicRank !== null)) {
      row.statusTag = "FORUM_HIJACKER";
    } else if (
      row.organicRank !== null &&
      row.organicRank <= 3 &&
      aiCount === 0
    ) {
      row.statusTag = "PARADOX";
    } else if (
      aiCount >= 1 &&
      (row.organicRank === null || row.organicRank >= 4)
    ) {
      row.statusTag = "AI_WINNER_UNDERDOG";
    } else if (row.organicRank !== null && row.organicRank <= 3 && aiCount >= 1) {
      row.statusTag = "BALANCED";
    } else {
      row.statusTag = "ORGANIC_ONLY";
    }
    return row;
  });

  // Sort: Target domain/top organic first or high AI visibility cleanly ranked.
  rows.sort((a, b) => {
    const rankA = a.organicRank ?? 99;
    const rankB = b.organicRank ?? 99;
    if (rankA !== rankB) return rankA - rankB;
    return b.aiSurfaceCount - a.aiSurfaceCount;
  });

  // Cross-engine overlap % = domains cited on >= 2 AI engines out of all AI-cited domains.
  const aiActiveRows = rows.filter((r) => r.aiSurfaceCount >= 1);
  const multiEngineRows = rows.filter((r) => r.aiSurfaceCount >= 2);
  const overlapPercent =
    aiActiveRows.length > 0
      ? Math.round((multiEngineRows.length / aiActiveRows.length) * 100)
      : 0;

  // Paradox domain: highest organic rank with fewest (ideally 0) AI surface hits.
  const rankedRows = rows.filter((r) => r.organicRank !== null);
  const targetRow = collected.targetDomain
    ? rows.find((r) => r.domain === collected.targetDomain)
    : undefined;

  let topParadoxDomain: DomainMatrixRow | null = null;
  if (targetRow && targetRow.aiSurfaceCount <= 1) {
    topParadoxDomain = targetRow;
  } else {
    const sortedParadox = [...rankedRows].sort((a, b) => {
      if (a.aiSurfaceCount !== b.aiSurfaceCount) {
        return a.aiSurfaceCount - b.aiSurfaceCount;
      }
      return (a.organicRank ?? 99) - (b.organicRank ?? 99);
    });
    topParadoxDomain =
      sortedParadox.find((r) => r.aiSurfaceCount < 2) ?? sortedParadox[0] ?? null;
  }

  // Top AI winner distinct from Paradox domain (preferring editorial/brand URLs over pure forums).
  const aiCandidates = [...aiActiveRows].sort((a, b) => {
    const aForumPenalty = a.isForumHijacker ? 1 : 0;
    const bForumPenalty = b.isForumHijacker ? 1 : 0;
    if (aForumPenalty !== bForumPenalty) return aForumPenalty - bForumPenalty;
    if (b.aiSurfaceCount !== a.aiSurfaceCount) {
      return b.aiSurfaceCount - a.aiSurfaceCount;
    }
    return (b.organicRank ?? 99) - (a.organicRank ?? 99);
  });

  const topAiWinnerDomain =
    aiCandidates.find((r) => r.domain !== topParadoxDomain?.domain) ??
    aiCandidates[0] ??
    null;

  return {
    matrix: rows,
    overlapPercent,
    topParadoxDomain,
    topAiWinnerDomain,
  };
}

/**
 * Picks up to 2 URLs for /scrape (Organic-#1/Target vs AI-Cited Winner).
 */
export function selectTwoScrapeUrls(
  collected: CollectedFourSurfaces,
  topParadoxDomain: DomainMatrixRow | null,
  topAiWinnerDomain: DomainMatrixRow | null,
): { targetUrl: string; winnerUrl: string } {
  const cleanTarget = normalizeDomain(collected.targetDomain);
  const targetCandidate =
    (cleanTarget
      ? collected.google.organicResults.find((r) => r.domain === cleanTarget)
          ?.link ||
        collected.aiMode.references.find((r) => r.domain === cleanTarget)
          ?.link ||
        collected.aiOverview.references.find((r) => r.domain === cleanTarget)
          ?.link ||
        `https://${cleanTarget}/`
      : undefined) ||
    topParadoxDomain?.organicUrl ||
    topParadoxDomain?.aiModeUrls[0] ||
    collected.google.organicResults[0]?.link ||
    "";

  const winnerPool = [
    ...(topAiWinnerDomain?.aiModeUrls ?? []),
    ...(topAiWinnerDomain?.aiOverviewUrls ?? []),
    ...(topAiWinnerDomain?.organicUrl ? [topAiWinnerDomain.organicUrl] : []),
    ...collected.aiMode.references.map((r) => r.link),
    ...collected.aiOverview.references.map((r) => r.link),
    ...collected.google.organicResults.map((r) => r.link),
  ].filter(Boolean);

  const winnerCandidate =
    winnerPool.find(
      (u) =>
        u !== targetCandidate &&
        normalizeDomain(u) !== normalizeDomain(targetCandidate),
    ) ||
    winnerPool.find((u) => u !== targetCandidate) ||
    "";

  return {
    targetUrl: targetCandidate,
    winnerUrl: winnerCandidate,
  };
}

/**
 * Picks the best URL for the explicit Rival domain when running 2-Website Compare mode.
 */
export function selectRivalScrapeUrl(
  collected: CollectedFourSurfaces,
): string {
  const cleanRival = normalizeDomain(collected.competitorDomain);
  if (!cleanRival) return "";
  return (
    collected.google.organicResults.find((r) => r.domain === cleanRival)?.link ||
    collected.aiMode.references.find((r) => r.domain === cleanRival)?.link ||
    collected.aiOverview.references.find((r) => r.domain === cleanRival)?.link ||
    `https://${cleanRival}/`
  );
}

/**
 * Computes head-to-head Citation Battle: explicit Target vs Rival when both are
 * supplied, Target vs auto-discovered AI Leader in 1-Website mode, or
 * Organic #1/Paradox vs AI Leader in Query-Only discovery mode.
 */
export function buildRivalScorecard(
  collected: CollectedFourSurfaces,
  matrix: DomainMatrixRow[],
  topAiWinnerDomain?: DomainMatrixRow | null,
  topParadoxDomain?: DomainMatrixRow | null,
): RivalScorecard | null {
  const explicitTarget = normalizeDomain(collected.targetDomain);
  const explicitRival = normalizeDomain(collected.competitorDomain);

  const targetDomain =
    explicitTarget ||
    topParadoxDomain?.domain ||
    collected.google.organicResults[0]?.domain ||
    "";
  if (!targetDomain) return null;

  const autoAiCandidate =
    (topAiWinnerDomain && topAiWinnerDomain.domain !== targetDomain
      ? topAiWinnerDomain.domain
      : null) ||
    [...matrix]
      .sort((a, b) => b.aiSurfaceCount - a.aiSurfaceCount)
      .find((r) => r.domain !== targetDomain && !r.isForumHijacker)?.domain ||
    matrix.find((r) => r.domain !== targetDomain)?.domain ||
    "";

  const rivalDomain =
    explicitRival && explicitRival !== targetDomain
      ? explicitRival
      : autoAiCandidate;
  if (!rivalDomain || rivalDomain === targetDomain) return null;

  const benchmarkMode: RivalScorecard["benchmarkMode"] =
    explicitRival && explicitRival !== targetDomain
      ? "explicit_rival"
      : explicitTarget
        ? "auto_ai_leader"
        : "query_discovery";

  const targetRow = matrix.find((r) => r.domain === targetDomain);
  const rivalRow = matrix.find((r) => r.domain === rivalDomain);

  const surfaces: RivalScorecard["surfaces"] = [];
  const stolenSurfaces: string[] = [];

  // 1. Google Organic
  const tRank = targetRow?.organicRank ?? null;
  const rRank = rivalRow?.organicRank ?? null;
  const orgWinner: "target" | "competitor" | "tie" | "none" =
    tRank !== null && rRank !== null
      ? tRank < rRank
        ? "target"
        : rRank < tRank
          ? "competitor"
          : "tie"
      : tRank !== null
        ? "target"
        : rRank !== null
          ? "competitor"
          : "none";
  surfaces.push({
    surface: "Google Organic",
    targetWins: tRank !== null ? `Rank #${tRank}` : "Not Top 10",
    competitorWins: rRank !== null ? `Rank #${rRank}` : "Not Top 10",
    winner: orgWinner,
  });

  // 2. AI Overview
  const tAio = targetRow?.aiOverviewCited ?? false;
  const rAio = rivalRow?.aiOverviewCited ?? false;
  const aioWinner =
    tAio && !rAio
      ? "target"
      : rAio && !tAio
        ? "competitor"
        : tAio && rAio
          ? "tie"
          : "none";
  if (aioWinner === "competitor") stolenSurfaces.push("Google AI Overview");
  surfaces.push({
    surface: "Google AI Overview",
    targetWins: tAio ? `Cited (${targetRow?.aiOverviewIndexes.join(", ")})` : "Skipped",
    competitorWins: rAio ? `Cited (${rivalRow?.aiOverviewIndexes.join(", ")})` : "Skipped",
    winner: aioWinner,
  });

  // 3. AI Mode
  const tAim = targetRow?.aiModeCited ?? false;
  const rAim = rivalRow?.aiModeCited ?? false;
  const aimWinner =
    tAim && !rAim
      ? "target"
      : rAim && !tAim
        ? "competitor"
        : tAim && rAim
          ? "tie"
          : "none";
  if (aimWinner === "competitor") stolenSurfaces.push("Google AI Mode");
  surfaces.push({
    surface: "Google AI Mode",
    targetWins: tAim ? `Cited (${targetRow?.aiModeIndexes.join(", ")})` : "Skipped",
    competitorWins: rAim ? `Cited (${rivalRow?.aiModeIndexes.join(", ")})` : "Skipped",
    winner: aimWinner,
  });

  // 4. ChatGPT
  const tGpt = targetRow?.chatGptMentioned ?? false;
  const rGpt = rivalRow?.chatGptMentioned ?? false;
  const gptWinner =
    tGpt && !rGpt
      ? "target"
      : rGpt && !tGpt
        ? "competitor"
        : tGpt && rGpt
          ? "tie"
          : "none";
  if (gptWinner === "competitor") stolenSurfaces.push("ChatGPT");
  surfaces.push({
    surface: "ChatGPT",
    targetWins: tGpt
      ? `Mentioned (${targetRow?.chatGptMatchType ?? "match"})`
      : "Omitted",
    competitorWins: rGpt
      ? `Mentioned (${rivalRow?.chatGptMatchType ?? "match"})`
      : "Omitted",
    winner: gptWinner,
  });

  return {
    benchmarkMode,
    targetDomain,
    competitorDomain: rivalDomain,
    targetOrganicRank: tRank,
    competitorOrganicRank: rRank,
    targetAiHits: targetRow?.aiSurfaceCount ?? 0,
    competitorAiHits: rivalRow?.aiSurfaceCount ?? 0,
    surfaces,
    stolenSurfaces,
  };
}

/**
 * Merges and deduplicates AI Mode shopping_results + SERP inline_shopping for Product Visibility Mode.
 */
export function mergeShoppingOffers(
  collected: CollectedFourSurfaces,
): ShoppingOfferItem[] {
  const combined = [
    ...collected.aiMode.shoppingResults,
    ...collected.google.inlineShopping,
  ];
  const seen = new Set<string>();
  const deduped: ShoppingOfferItem[] = [];

  for (const item of combined) {
    const key = `${item.title.toLowerCase()}::${item.source.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }

  // Flag whether target domain appears cleanly as a merchant.
  if (collected.targetDomain) {
    const stem = brandStemFromDomain(collected.targetDomain);
    return deduped.map((offer) => {
      const ownedByTarget =
        offer.domain === collected.targetDomain ||
        offer.source.toLowerCase().includes(stem);
      return ownedByTarget
        ? {
            ...offer,
            source: `${offer.source} (Target Match)`,
          }
        : offer;
    });
  }

  return deduped;
}

const PAWC_GENERIC_STEMS = new Set([
  "best",
  "shop",
  "news",
  "tech",
  "guide",
  "health",
  "money",
  "smart",
  "cloud",
  "compare",
  "review",
  "reviews",
  "deals",
  "store",
  "blog",
  "home",
  "info",
  "fast",
  "free",
  "docs",
  "mail",
  "help",
  "wiki",
  "data",
  "wise",
  "ring",
  "line",
]);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function domainMatchesSentence(sentence: string, dom: string, stem: string): boolean {
  const lower = sentence.toLowerCase();
  if (lower.includes(dom)) return true;
  const cleanStem = stem.toLowerCase();
  if (cleanStem.length < 4 || PAWC_GENERIC_STEMS.has(cleanStem)) return false;
  return new RegExp(`\\b${escapeRegExp(cleanStem)}\\b`, "i").test(sentence);
}

/**
 * Computes GEO-bench Position-Adjusted Word Count (PAWC %, arXiv:2311.09735)
 * and Mean Reciprocal Rank (MRR) across AI Overview, AI Mode, and ChatGPT.
 */
export function enrichMatrixQuantitativeMetrics(
  collected: CollectedFourSurfaces,
  matrix: DomainMatrixRow[],
): DomainMatrixRow[] {
  const domainWeightedWords = new Map<string, number>();
  let totalWeightedWords = 0;

  const surfaces: Array<{
    text: string;
    refDomains: string[];
  }> = [
    {
      text: collected.aiOverview.answerText,
      refDomains: collected.aiOverview.references.map((r) => r.domain),
    },
    {
      text: collected.aiMode.answerText,
      refDomains: collected.aiMode.references.map((r) => r.domain),
    },
    {
      text: collected.chatGpt.assistantMarkdown,
      refDomains: collected.chatGpt.mentions.map((m) => m.domain),
    },
  ];

  const matrixDomains = matrix.map((r) => r.domain);

  for (const surf of surfaces) {
    const cleanText = surf.text.trim();
    if (!cleanText) continue;

    const sentences = cleanText
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 12);

    const n = sentences.length;
    for (let i = 0; i < n; i += 1) {
      const sentence = sentences[i];
      const wc = sentence.split(/\s+/).filter(Boolean).length;
      if (wc === 0) continue;

      // Early citations carry sharply higher PAWC weight (decaying down to 0.25 at tail).
      const posWeight =
        n <= 1 ? 1 : Math.max(0.25, 1 - 0.7 * (i / (n - 1)));
      const weightedWc = wc * posWeight;
      totalWeightedWords += weightedWc;

      const matched = new Set<string>();
      for (const dom of matrixDomains) {
        const stem = brandStemFromDomain(dom);
        if (domainMatchesSentence(sentence, dom, stem)) {
          matched.add(dom);
        }
      }

      if (matched.size > 0) {
        const splitWeight = weightedWc / matched.size;
        for (const dom of matched) {
          domainWeightedWords.set(
            dom,
            (domainWeightedWords.get(dom) ?? 0) + splitWeight,
          );
        }
      }
    }
  }

  const activeSurfaceCount =
    (collected.google.organicResults.length > 0 ? 1 : 0) +
    (collected.aiOverview.answerText.trim() ||
    collected.aiOverview.references.length > 0
      ? 1
      : 0) +
    (collected.aiMode.answerText.trim() || collected.aiMode.references.length > 0
      ? 1
      : 0) +
    (collected.chatGpt.assistantMarkdown.trim() ? 1 : 0);

  return matrix.map((row) => {
    const weighted = domainWeightedWords.get(row.domain) ?? 0;
    const pawcShare =
      totalWeightedWords > 0
        ? Math.round((weighted / totalWeightedWords) * 1000) / 10
        : 0;

    const invRanks = [
      row.organicRank ? 1 / row.organicRank : 0,
      row.aiOverviewIndexes.length > 0
        ? 1 / Math.max(1, Math.min(...row.aiOverviewIndexes))
        : 0,
      row.aiModeIndexes.length > 0
        ? 1 / Math.max(1, Math.min(...row.aiModeIndexes))
        : 0,
      row.chatGptMentioned ? 1 : 0,
    ];
    const mrr =
      Math.round(
        (invRanks.reduce((a, b) => a + b, 0) / Math.max(1, activeSurfaceCount)) *
          1000,
      ) / 1000;

    return {
      ...row,
      pawcShare,
      mrr,
    };
  });
}
