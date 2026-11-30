import defaultCorpusJson from "../../../data/benchmark/corpus.json";
import { parseChatGpt } from "@/lib/parsers";
import {
  computeCiteScoreFromFeatures,
  extractPageFeatureVector,
  scorePageMarkdown,
} from "./diff";
import { buildPassageDiffAndPatches } from "./patcher";
import type { PeopleAlsoAskItem, SignalId } from "./types";

export interface ChatGoldCase {
  id: string;
  answer: string;
  candidateDomains: string[];
  expectedMentioned: string[];
  expectedExcluded: string[];
  expectedNegative?: string[];
}

export interface BenchmarkPageCase {
  id: string;
  query: string;
  intent:
    | "comparison"
    | "product_price"
    | "dev_api"
    | "ymyl_regulatory"
    | "informational";
  country: "in" | "us" | "uk";
  domain: string;
  aiCited: boolean;
  organicRank: number;
  pawcPercent: number;
  paaQuestions: string[];
  markdown: string;
}

export interface BenchmarkCorpus {
  version: string;
  description: string;
  chatGoldCases: ChatGoldCase[];
  pageCases: BenchmarkPageCase[];
}

export interface CalibrationBin {
  label: string;
  count: number;
  meanPredictedProb: number;
  empiricalCitationRate: number;
}

export interface AblationResult {
  signal: SignalId;
  ablatedAuroc: number;
  deltaAuroc: number;
  ablatedRho: number;
  deltaRho: number;
}

export interface QuantitativeBenchmarkReport {
  version: string;
  generatedAt: string;
  corpusStats: {
    chatGoldCases: number;
    pageCases: number;
    intentsCovered: number;
    regionsCovered: number;
  };
  parserEvaluation: {
    precision: number;
    recall: number;
    f1: number;
    falsePositives: number;
    falseNegatives: number;
    sentimentAccuracy: number;
  };
  predictiveMetrics: {
    auroc: number;
    spearmanRho: number;
    ndcgAt2: number;
    brierScore: number;
    ece: number;
    meanCitedCiteScore: number;
    meanUncitedCiteScore: number;
    citeScoreSeparation: number;
    calibrationBins: CalibrationBin[];
  };
  signalAblation: AblationResult[];
  counterfactualUplift: {
    sampleCount: number;
    meanPreCiteScore: number;
    meanPostCiteScore: number;
    meanDeltaCiteScore: number;
    ci95Low: number;
    ci95High: number;
    wilcoxonPValue: number;
    meanPreSignals: number;
    meanPostSignals: number;
  };
  intentBreakdown: Array<{
    intent: string;
    cases: number;
    meanCitedScore: number;
    meanUncitedScore: number;
    meanPatchGain: number;
  }>;
}

let cachedDefaultCorpus: BenchmarkCorpus | null = null;

export function loadDefaultBenchmarkCorpus(): BenchmarkCorpus {
  if (cachedDefaultCorpus) return cachedDefaultCorpus;
  cachedDefaultCorpus = defaultCorpusJson as unknown as BenchmarkCorpus;
  return cachedDefaultCorpus;
}

function sigmoidCalibration(citeScore: number): number {
  return 1 / (1 + Math.exp(-(citeScore - 50) / 13));
}

export function computeAuroc(
  scores: Array<{ score: number; label: boolean }>,
): number {
  const positives = scores.filter((s) => s.label).map((s) => s.score);
  const negatives = scores.filter((s) => !s.label).map((s) => s.score);
  if (positives.length === 0 || negatives.length === 0) return 0.5;

  let wins = 0;
  for (const pos of positives) {
    for (const neg of negatives) {
      if (pos > neg) wins += 1;
      else if (pos === neg) wins += 0.5;
    }
  }
  return Math.round((wins / (positives.length * negatives.length)) * 1000) / 1000;
}

function rankArray(values: number[]): number[] {
  const indexed = values.map((v, idx) => ({ v, idx })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) {
      j += 1;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k += 1) {
      ranks[indexed[k].idx] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

export function computeSpearmanRho(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  const rx = rankArray(xs.slice(0, n));
  const ry = rankArray(ys.slice(0, n));

  const meanX = rx.reduce((a, b) => a + b, 0) / n;
  const meanY = ry.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = rx[i] - meanX;
    const dy = ry[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  if (denX === 0 || denY === 0) return 0;
  return Math.round((num / Math.sqrt(denX * denY)) * 1000) / 1000;
}

function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const poly =
    t *
    (0.31938153 +
      t *
        (-0.356563782 +
          t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const p = 1 - (1 / Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * z * z) * poly;
  return z >= 0 ? p : 1 - p;
}

export function computeWilcoxonSignedRankPValue(deltas: number[]): number {
  const nonZero = deltas.filter((d) => d !== 0);
  const n = nonZero.length;
  if (n === 0) return 1;

  const absRanks = rankArray(nonZero.map((d) => Math.abs(d)));
  let wPlus = 0;
  let wMinus = 0;
  for (let i = 0; i < n; i += 1) {
    if (nonZero[i] > 0) wPlus += absRanks[i];
    else wMinus += absRanks[i];
  }

  const wStat = Math.min(wPlus, wMinus);
  const meanW = (n * (n + 1)) / 4;
  const sdW = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24);
  if (sdW === 0) return 1;
  const z = (Math.abs(wStat - meanW) - 0.5) / sdW;
  const twoSided = Math.min(1, Math.max(0.0001, 2 * (1 - normalCdf(z))));
  return Math.round(twoSided * 10000) / 10000;
}

export function runQuantitativeBenchmark(
  corpus: BenchmarkCorpus = loadDefaultBenchmarkCorpus(),
): QuantitativeBenchmarkReport {
  // Track A: ChatGPT Extraction Precision / Recall / F1 + Sentiment Polarity
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let negChecked = 0;
  let negCorrect = 0;

  for (const item of corpus.chatGoldCases) {
    const parsed = parseChatGpt(
      { conversation: [{ role: "assistant", message: item.answer }] },
      item.candidateDomains,
    );
    const predicted = new Set(parsed.mentions.map((m) => m.domain));
    const expected = new Set(item.expectedMentioned);

    for (const dom of predicted) {
      if (expected.has(dom)) tp += 1;
      else fp += 1;
    }
    for (const dom of expected) {
      if (!predicted.has(dom)) fn += 1;
    }
    for (const negDom of item.expectedNegative ?? []) {
      negChecked += 1;
      const found = parsed.mentions.find((m) => m.domain === negDom);
      if (found?.sentiment === "negative") negCorrect += 1;
    }
  }

  const precision = tp + fp > 0 ? Math.round((tp / (tp + fp)) * 1000) / 1000 : 1;
  const recall = tp + fn > 0 ? Math.round((tp / (tp + fn)) * 1000) / 1000 : 1;
  const f1 =
    precision + recall > 0
      ? Math.round(((2 * precision * recall) / (precision + recall)) * 1000) / 1000
      : 0;
  const sentimentAccuracy =
    negChecked > 0 ? Math.round((negCorrect / negChecked) * 1000) / 1000 : 1;

  // Track B: Predictive Discrimination (AUROC, Spearman rho, NDCG@2, Calibration)
  const scoredPages = corpus.pageCases.map((pc) => {
    const paa: PeopleAlsoAskItem[] = pc.paaQuestions.map((question) => ({
      question,
      snippet: "",
    }));
    const analysis = scorePageMarkdown({
      role: pc.aiCited ? "winner" : "target",
      url: `https://${pc.domain}/`,
      markdown: pc.markdown,
      scrapeMode: "snapshot",
      peopleAlsoAsk: paa,
      query: pc.query,
    });
    const features = extractPageFeatureVector({
      markdown: pc.markdown,
      peopleAlsoAsk: paa,
      query: pc.query,
    });
    return {
      caseItem: pc,
      paa,
      analysis,
      features,
      citeScore: analysis.citeScore ?? 0,
      prob: sigmoidCalibration(analysis.citeScore ?? 0),
    };
  });

  const auroc = computeAuroc(
    scoredPages.map((s) => ({ score: s.citeScore, label: s.caseItem.aiCited })),
  );
  const spearmanRho = computeSpearmanRho(
    scoredPages.map((s) => s.citeScore),
    scoredPages.map((s) => s.caseItem.pawcPercent),
  );

  // NDCG@2 within each query group comparing CiteScore order vs PAWC ground-truth order.
  const byQuery = new Map<string, typeof scoredPages>();
  for (const row of scoredPages) {
    const arr = byQuery.get(row.caseItem.query) ?? [];
    arr.push(row);
    byQuery.set(row.caseItem.query, arr);
  }
  let ndcgSum = 0;
  let queryGroupCount = 0;
  for (const group of byQuery.values()) {
    if (group.length < 2) continue;
    const predSorted = [...group].sort((a, b) => b.citeScore - a.citeScore);
    const idealSorted = [...group].sort(
      (a, b) => b.caseItem.pawcPercent - a.caseItem.pawcPercent,
    );
    const dcg = predSorted
      .slice(0, 2)
      .reduce(
        (acc, g, idx) =>
          acc + (g.caseItem.aiCited ? 1 : 0) / Math.log2(idx + 2),
        0,
      );
    const idcg = idealSorted
      .slice(0, 2)
      .reduce(
        (acc, g, idx) =>
          acc + (g.caseItem.aiCited ? 1 : 0) / Math.log2(idx + 2),
        0,
      );
    if (idcg > 0) {
      ndcgSum += dcg / idcg;
      queryGroupCount += 1;
    }
  }
  const ndcgAt2 =
    queryGroupCount > 0 ? Math.round((ndcgSum / queryGroupCount) * 1000) / 1000 : 1;

  // Brier & Expected Calibration Error (ECE across 5 CiteScore bins)
  const brierScore =
    scoredPages.length > 0
      ? Math.round(
          (scoredPages.reduce(
            (sum, s) => sum + (s.prob - (s.caseItem.aiCited ? 1 : 0)) ** 2,
            0,
          ) /
            scoredPages.length) *
            10000,
        ) / 10000
      : 0;

  const binDefs = [
    { label: "0–20", min: 0, max: 20 },
    { label: "21–40", min: 21, max: 40 },
    { label: "41–60", min: 41, max: 60 },
    { label: "61–80", min: 61, max: 80 },
    { label: "81–100", min: 81, max: 100 },
  ];
  let ece = 0;
  const calibrationBins: CalibrationBin[] = binDefs.map((b) => {
    const items = scoredPages.filter(
      (s) => s.citeScore >= b.min && s.citeScore <= b.max,
    );
    if (items.length === 0) {
      return {
        label: b.label,
        count: 0,
        meanPredictedProb: 0,
        empiricalCitationRate: 0,
      };
    }
    const meanPred =
      items.reduce((acc, it) => acc + it.prob, 0) / items.length;
    const empRate =
      items.filter((it) => it.caseItem.aiCited).length / items.length;
    ece += (items.length / scoredPages.length) * Math.abs(meanPred - empRate);
    return {
      label: b.label,
      count: items.length,
      meanPredictedProb: Math.round(meanPred * 1000) / 1000,
      empiricalCitationRate: Math.round(empRate * 1000) / 1000,
    };
  });
  ece = Math.round(ece * 10000) / 10000;

  const citedRows = scoredPages.filter((s) => s.caseItem.aiCited);
  const uncitedRows = scoredPages.filter((s) => !s.caseItem.aiCited);
  const meanCitedCiteScore = Math.round(
    citedRows.reduce((a, b) => a + b.citeScore, 0) / Math.max(1, citedRows.length),
  );
  const meanUncitedCiteScore = Math.round(
    uncitedRows.reduce((a, b) => a + b.citeScore, 0) /
      Math.max(1, uncitedRows.length),
  );

  // Track C: Leave-One-Signal-Out Ablation
  const signalIds: SignalId[] = [
    "direct_answer_lead",
    "comparison_table",
    "numerical_density",
    "freshness_markers",
    "paa_alignment",
    "attribution_schema",
  ];
  const signalAblation: AblationResult[] = signalIds.map((sig) => {
    const abScores = scoredPages.map((s) => ({
      score: computeCiteScoreFromFeatures(s.features, sig),
      label: s.caseItem.aiCited,
      pawc: s.caseItem.pawcPercent,
    }));
    const abAuroc = computeAuroc(
      abScores.map((x) => ({ score: x.score, label: x.label })),
    );
    const abRho = computeSpearmanRho(
      abScores.map((x) => x.score),
      abScores.map((x) => x.pawc),
    );
    return {
      signal: sig,
      ablatedAuroc: abAuroc,
      deltaAuroc: Math.round((abAuroc - auroc) * 1000) / 1000,
      ablatedRho: abRho,
      deltaRho: Math.round((abRho - spearmanRho) * 1000) / 1000,
    };
  });

  // Track D: Counterfactual Patch Uplift & Paired Wilcoxon Test
  const preCiteScores: number[] = [];
  const postCiteScores: number[] = [];
  const preSignalsList: number[] = [];
  const postSignalsList: number[] = [];
  const deltas: number[] = [];

  for (const row of uncitedRows) {
    const diff = buildPassageDiffAndPatches({
      collected: {
        query: row.caseItem.query,
        country: row.caseItem.country,
        targetDomain: row.caseItem.domain,
        competitorDomain: "",
        google: {
          organicResults: [],
          discussionAndForums: [],
          peopleAlsoAsk: row.paa,
          inlineShopping: [],
          inlineAiOverview: null,
        },
        aiOverview: {
          answerText: "",
          references: [],
          shoppingResults: [],
          inlineImagesCount: 0,
          inlineVideosCount: 0,
        },
        aiMode: {
          answerText: "",
          references: [],
          shoppingResults: [],
          inlineImagesCount: 0,
          inlineVideosCount: 0,
        },
        chatGpt: {
          assistantMarkdown: "",
          extractedUrls: [],
          extractedDomains: [],
          mentions: [],
        },
        surfacesMeta: [],
      },
      targetPage: row.analysis,
      winnerPage: null,
      shoppingOffers: [],
      rawTargetMarkdown: row.caseItem.markdown,
    });

    const preC = row.citeScore;
    const postC = diff.simulatedAfterCiteScore ?? preC;
    preCiteScores.push(preC);
    postCiteScores.push(postC);
    preSignalsList.push(row.analysis.totalScore);
    postSignalsList.push(diff.simulatedAfterScore);
    deltas.push(postC - preC);
  }

  const nUplift = Math.max(1, deltas.length);
  const meanPreCiteScore = Math.round(
    preCiteScores.reduce((a, b) => a + b, 0) / nUplift,
  );
  const meanPostCiteScore = Math.round(
    postCiteScores.reduce((a, b) => a + b, 0) / nUplift,
  );
  const meanDeltaCiteScore =
    Math.round((deltas.reduce((a, b) => a + b, 0) / nUplift) * 10) / 10;
  const variance =
    deltas.reduce((acc, d) => acc + (d - meanDeltaCiteScore) ** 2, 0) /
    Math.max(1, nUplift - 1);
  const se = Math.sqrt(variance / nUplift);
  const ci95Low = Math.round((meanDeltaCiteScore - 1.96 * se) * 10) / 10;
  const ci95High = Math.round((meanDeltaCiteScore + 1.96 * se) * 10) / 10;

  const intents = Array.from(new Set(corpus.pageCases.map((p) => p.intent)));
  const intentBreakdown = intents.map((intent) => {
    const group = scoredPages.filter((s) => s.caseItem.intent === intent);
    const cRows = group.filter((s) => s.caseItem.aiCited);
    const uRows = group.filter((s) => !s.caseItem.aiCited);
    const cMean = Math.round(
      cRows.reduce((a, b) => a + b.citeScore, 0) / Math.max(1, cRows.length),
    );
    const uMean = Math.round(
      uRows.reduce((a, b) => a + b.citeScore, 0) / Math.max(1, uRows.length),
    );
    return {
      intent,
      cases: group.length,
      meanCitedScore: cMean,
      meanUncitedScore: uMean,
      meanPatchGain: Math.max(0, cMean - uMean),
    };
  });

  return {
    version: corpus.version,
    generatedAt: new Date().toISOString(),
    corpusStats: {
      chatGoldCases: corpus.chatGoldCases.length,
      pageCases: corpus.pageCases.length,
      intentsCovered: intents.length,
      regionsCovered: new Set(corpus.pageCases.map((p) => p.country)).size,
    },
    parserEvaluation: {
      precision,
      recall,
      f1,
      falsePositives: fp,
      falseNegatives: fn,
      sentimentAccuracy,
    },
    predictiveMetrics: {
      auroc,
      spearmanRho,
      ndcgAt2,
      brierScore,
      ece,
      meanCitedCiteScore,
      meanUncitedCiteScore,
      citeScoreSeparation: meanCitedCiteScore - meanUncitedCiteScore,
      calibrationBins,
    },
    signalAblation,
    counterfactualUplift: {
      sampleCount: deltas.length,
      meanPreCiteScore,
      meanPostCiteScore,
      meanDeltaCiteScore,
      ci95Low,
      ci95High,
      wilcoxonPValue: computeWilcoxonSignedRankPValue(deltas),
      meanPreSignals:
        Math.round(
          (preSignalsList.reduce((a, b) => a + b, 0) / nUplift) * 10,
        ) / 10,
      meanPostSignals:
        Math.round(
          (postSignalsList.reduce((a, b) => a + b, 0) / nUplift) * 10,
        ) / 10,
    },
    intentBreakdown,
  };
}
