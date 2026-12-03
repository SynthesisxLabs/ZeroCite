import { normalizeDomain } from "@/lib/parsers";
import type {
  PageGeoAnalysis,
  PeopleAlsoAskItem,
  SignalId,
  SignalScoreDetail,
} from "./types";

const STOPWORDS = new Set([
  "what",
  "which",
  "when",
  "where",
  "why",
  "how",
  "the",
  "for",
  "and",
  "are",
  "does",
  "with",
  "best",
  "from",
  "into",
  "that",
  "this",
  "your",
  "under",
  "india",
  "in",
  "is",
  "to",
  "of",
  "a",
  "an",
  "on",
]);

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function cleanProseLines(markdown: string): string[] {
  return markdown
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .filter((block) => !block.startsWith("#"))
    .filter((block) => !block.startsWith("|"))
    .filter((block) => !/^(?:menu|home|login|sign in|cookie)/i.test(block));
}

function tokenizeKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !STOPWORDS.has(tok));
}

export interface GeoFeatureVector {
  leadFit: number;
  tableRichness: number;
  statDensity: number;
  freshnessScore: number;
  paaCoverage: number;
  attributionDensity: number;
}

export const CITE_SCORE_WEIGHTS: Record<keyof GeoFeatureVector, number> = {
  leadFit: 18,
  tableRichness: 20,
  statDensity: 22,
  freshnessScore: 10,
  paaCoverage: 14,
  attributionDensity: 16,
};

export function computeCiteScoreFromFeatures(
  features: GeoFeatureVector,
  ablateSignal?: SignalId,
): number {
  const signalMap: Record<SignalId, keyof GeoFeatureVector> = {
    direct_answer_lead: "leadFit",
    comparison_table: "tableRichness",
    numerical_density: "statDensity",
    freshness_markers: "freshnessScore",
    paa_alignment: "paaCoverage",
    attribution_schema: "attributionDensity",
  };
  const ablatedKey = ablateSignal ? signalMap[ablateSignal] : null;
  let score = 0;
  let maxWeight = 0;
  (Object.keys(CITE_SCORE_WEIGHTS) as Array<keyof GeoFeatureVector>).forEach((key) => {
    if (key === ablatedKey) return;
    const w = CITE_SCORE_WEIGHTS[key];
    maxWeight += w;
    score += Math.max(0, Math.min(1, features[key])) * w;
  });
  return maxWeight > 0 ? Math.round((score / maxWeight) * 100) : 0;
}

/**
 * Runs deterministic 6-signal GEO passage analysis + continuous calibrated CiteScore (0-100)
 * on extracted Markdown calibrated against arXiv:2311.09735 and chunk-retrieval benchmarks.
 */
export function scorePageMarkdown(options: {
  role: "target" | "winner" | "rival";
  url: string;
  markdown: string;
  scrapeMode: PageGeoAnalysis["scrapeMode"];
  peopleAlsoAsk: PeopleAlsoAskItem[];
  query?: string;
}): PageGeoAnalysis {
  const markdown = options.markdown.trim();
  const totalWords = countWords(markdown);
  const nonStructuralMarkdown = markdown
    .split("\n")
    .filter((line) => !/^\s*#/.test(line) && !/^\s*\|/.test(line))
    .join("\n");
  const allProseParagraphs = cleanProseLines(nonStructuralMarkdown);
  const openingProse: string[] = [];
  let openingWordsBudget = 0;
  for (const para of allProseParagraphs) {
    openingProse.push(para);
    openingWordsBudget += countWords(para);
    if (openingWordsBudget >= 180) break;
  }

  // 1. Direct-Answer Lead (30-85 word declarative paragraph within opening 180 words).
  const matchingLead = openingProse.find((p) => {
    const wc = countWords(p);
    return wc >= 30 && wc <= 85;
  });
  const s1Passed = Boolean(matchingLead);

  let leadFit = 0;
  if (matchingLead) {
    leadFit = 0.85;
    if (options.query) {
      const qToks = tokenizeKeywords(options.query);
      const leadToks = new Set(tokenizeKeywords(matchingLead));
      const matched = qToks.filter((t) => leadToks.has(t)).length;
      leadFit = qToks.length > 0 ? Math.min(1, 0.78 + 0.22 * (matched / Math.min(3, qToks.length))) : 0.92;
    } else {
      leadFit = 0.95;
    }
  } else if (openingProse[0]) {
    const firstWc = countWords(openingProse[0]);
    if (firstWc >= 18 && firstWc <= 120) leadFit = 0.4;
  }

  // 2. Structured Comparison Table (Markdown pipe table >= 3 rows or HTML table).
  const tableRows = markdown
    .split("\n")
    .filter((line) => /^\s*\|.+\|\s*$/.test(line) && !/^\s*\|[\s:-]+\|/.test(line));
  const hasHtmlTable = /<table[\s>][\s\S]*?<tr[\s>][\s\S]*?<tr[\s>]/i.test(markdown);
  const s2Passed = tableRows.length >= 3 || hasHtmlTable;
  const tableRichness =
    tableRows.length >= 3
      ? Math.min(1, tableRows.length / 4)
      : hasHtmlTable
        ? 0.9
        : Math.min(0.45, tableRows.length * 0.18);

  // 3. Numerical & Price Density (>= 6 deduplicated quantitative tokens per 500 words).
  const currentYear = new Date().getFullYear();
  const yearCutoff = new RegExp(`^20(?:1[5-9]|2[0-${Math.min(9, (currentYear % 10) + 1)}])$`);
  const quantMatches =
    markdown.match(
      /(?:₹|\$|€|£)?\d+(?:[.,]\d+)?(?:\s?(?:%|ms|s|g|kg|hrs?|hours?|days?|cr|credits?|T\+\d|X|K|M))?/gi,
    ) ?? [];
  const filteredQuant = Array.from(
    new Set(
      quantMatches
        .map((tok) => tok.trim().toLowerCase())
        .filter((tok) => !yearCutoff.test(tok)),
    ),
  );
  const densityPer500 =
    totalWords > 0
      ? Math.round((filteredQuant.length / Math.max(totalWords, 120)) * 500)
      : 0;
  const s3Passed = filteredQuant.length >= 6 && densityPer500 >= 6;
  const statDensity = Math.min(
    1,
    0.5 * Math.min(1, filteredQuant.length / 8) + 0.5 * Math.min(1, densityPer500 / 8),
  );

  // 4. Freshness & Temporal Markers (rolling current/previous year or Updated markers, ignoring copyright footers).
  const markdownWithoutCopyright = markdown.replace(
    /(?:©|&copy;|copyright(?:\s*\(c\))?)\s*(?:\d{4}\s*[-–—]\s*)?\d{4}[^\n]*/gi,
    " ",
  );
  const rollingYears = `${currentYear}|${currentYear - 1}`;
  const freshnessRegex = new RegExp(
    `\\b(?:${rollingYears}|updated\\s+(?:in\\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|latest\\s+(?:circular|pricing|${rollingYears})|${currentYear}-\\d{2}-\\d{2})\\b`,
    "i",
  );
  const freshnessMatch = markdownWithoutCopyright.match(freshnessRegex);
  const s4Passed = Boolean(freshnessMatch);
  const freshnessScore = freshnessMatch
    ? freshnessMatch[0].includes(String(currentYear))
      ? 1
      : 0.78
    : 0;

  // 5. PAA Question Alignment (headings intersecting >= 2 PAA questions, or >=2 question-form headings).
  const mdHeadings = markdown
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^#{2,3}\s+/.test(line))
    .map((line) => line.replace(/^#{2,3}\s+/, ""));
  const htmlHeadings = Array.from(
    markdown.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi),
  )
    .map((m) => m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const headings = [...mdHeadings, ...htmlHeadings];

  let matchedPaaCount = 0;
  if (options.peopleAlsoAsk.length > 0) {
    for (const paa of options.peopleAlsoAsk) {
      const qTokens = tokenizeKeywords(paa.question);
      const minOverlap = qTokens.length <= 2 ? 1 : 2;
      const hit = headings.some((h) => {
        const hTokens = new Set(tokenizeKeywords(h));
        let overlap = 0;
        for (const tok of qTokens) {
          if (hTokens.has(tok)) overlap += 1;
        }
        return overlap >= minOverlap;
      });
      if (hit) matchedPaaCount += 1;
    }
  } else {
    matchedPaaCount = headings.filter((h) => h.includes("?")).length;
  }
  const requiredPaa = options.peopleAlsoAsk.length === 1 ? 1 : 2;
  const s5Passed = matchedPaaCount >= requiredPaa;
  const paaCoverage =
    options.peopleAlsoAsk.length > 0
      ? Math.min(1, matchedPaaCount / Math.min(3, options.peopleAlsoAsk.length))
      : Math.min(1, matchedPaaCount / 3);

  // 6. Attribution & Schema Readiness (sources cited / authority markers / schema metadata / external citation links).
  const pageDomain = normalizeDomain(options.url);
  const NON_CITATION_HOSTS = new Set([
    "x.com",
    "twitter.com",
    "linkedin.com",
    "facebook.com",
    "instagram.com",
    "youtube.com",
    "youtu.be",
    "tiktok.com",
    "fonts.googleapis.com",
    "fonts.gstatic.com",
    "cdn.jsdelivr.net",
  ]);
  const explicitAttributionMatches =
    markdown.match(
      /(?:sources?\s+cited|according\s+to|verified\s+against|per\s+the\b|references?:?|citation|RBI|NPCI|FSSAI|NABL|Eurofins|ISO\s*\d+|SOC\s*2|HIPAA|GDPR|application\/ld\+json|schema\.org)/gi,
    ) ?? [];
  const linkedUrls = [
    ...Array.from(markdown.matchAll(/\[[^\]]+\]\((https?:\/\/[^\s)]+)\)/gi)).map((m) => m[1]),
    ...Array.from(markdown.matchAll(/href=["'](https?:\/\/[^"']+)["']/gi)).map((m) => m[1]),
  ];
  const externalCitationUrls = linkedUrls.filter((rawUrl) => {
    const host = normalizeDomain(rawUrl);
    if (!host || host === pageDomain || NON_CITATION_HOSTS.has(host)) return false;
    return !/\.(?:png|jpe?g|gif|svg|webp|ico|css|js|woff2?)(?:$|\?)/i.test(rawUrl);
  });
  const totalAttributionCount =
    explicitAttributionMatches.length + externalCitationUrls.length;
  const attributionMatch =
    explicitAttributionMatches[0] ?? externalCitationUrls[0] ?? null;
  const s6Passed = Boolean(attributionMatch);
  const attributionDensity = Math.min(1, totalAttributionCount / 3);

  const features: GeoFeatureVector = {
    leadFit,
    tableRichness,
    statDensity,
    freshnessScore,
    paaCoverage,
    attributionDensity,
  };
  const citeScore = computeCiteScoreFromFeatures(features);

  const signals: SignalScoreDetail[] = [
    {
      id: "direct_answer_lead",
      label: "Direct-Answer Lead (30–85w)",
      passed: s1Passed,
      points: s1Passed ? 1 : 0,
      evidence: matchingLead
        ? `Found ${countWords(matchingLead)}-word lead answer in opening 180 words.`
        : "Opening 180 words lack a self-contained 30–85 word declarative verdict paragraph.",
      recommendation:
        "Add a 45–60 word declarative summary right below the H1 answering who/pricing/verdict.",
    },
    {
      id: "comparison_table",
      label: "Structured Comparison Table",
      passed: s2Passed,
      points: s2Passed ? 1 : 0,
      evidence: s2Passed
        ? `Detected ${tableRows.length || 3}+ structured table rows.`
        : "No Markdown comparison table (|---|---|) or spec grid with >= 3 rows detected.",
      recommendation:
        "Insert a 4-column Markdown specification/pricing table for clean LLM chunk extraction.",
    },
    {
      id: "numerical_density",
      label: "Numerical & Price Density",
      passed: s3Passed,
      points: s3Passed ? 1 : 0,
      evidence: `${filteredQuant.length} unique figures (~${densityPer500}/500 words).`,
      recommendation:
        "Replace vague adjectives with concrete ₹/$ rates, % fees, SLAs, or measured specs (arXiv:2311.09735).",
    },
    {
      id: "freshness_markers",
      label: `${currentYear - 1}/${currentYear} Freshness Markers`,
      passed: s4Passed,
      points: s4Passed ? 1 : 0,
      evidence: freshnessMatch
        ? `Matched marker "${freshnessMatch[0]}".`
        : `Zero explicit ${currentYear - 1}/${currentYear} or Updated date markers found.`,
      recommendation:
        `Include explicit 'Updated ${currentYear}' heading date and current-year policy/pricing references.`,
    },
    {
      id: "paa_alignment",
      label: "People Also Ask Heading Alignment",
      passed: s5Passed,
      points: s5Passed ? 1 : 0,
      evidence: `${matchedPaaCount} heading(s) aligned with Google PAA buyer questions.`,
      recommendation:
        "Convert top uncovered People Also Ask questions into exact H2 Q&A sections.",
    },
    {
      id: "attribution_schema",
      label: "Attribution & Schema Readiness",
      passed: s6Passed,
      points: s6Passed ? 1 : 0,
      evidence: attributionMatch
        ? `Detected ${totalAttributionCount} citation/evidence marker(s), e.g. "${attributionMatch}".`
        : "Missing outbound source citations, primary standards, or JSON-LD product/FAQ markup cues.",
      recommendation:
        "Cite verifiable standards/sources explicitly and embed compliant JSON-LD schema.",
    },
  ];

  const totalScore = signals.reduce((sum, s) => sum + s.points, 0);

  return {
    role: options.role,
    url: options.url,
    domain: normalizeDomain(options.url),
    scrapeMode: options.scrapeMode,
    markdownLength: markdown.length,
    wordCount: totalWords,
    excerpt: markdown.slice(0, 650),
    totalScore,
    maxScore: 6,
    citeScore,
    uniqueQuantCount: filteredQuant.length,
    signals,
  };
}

/**
 * Extracts normalized [0..1] feature vector cleanly for out-of-fold ablation & AUROC calibration.
 */
export function extractPageFeatureVector(options: {
  markdown: string;
  peopleAlsoAsk: PeopleAlsoAskItem[];
  query?: string;
}): GeoFeatureVector {
  const analysis = scorePageMarkdown({
    role: "winner",
    url: "https://benchmark.local/",
    markdown: options.markdown,
    scrapeMode: "snapshot",
    peopleAlsoAsk: options.peopleAlsoAsk,
    query: options.query,
  });

  const sMap = new Map(analysis.signals.map((s) => [s.id, s]));
  return {
    leadFit: sMap.get("direct_answer_lead")?.passed ? 1 : 0.15,
    tableRichness: sMap.get("comparison_table")?.passed ? 1 : 0.1,
    statDensity: Math.min(1, (analysis.uniqueQuantCount ?? 0) / 8),
    freshnessScore: sMap.get("freshness_markers")?.passed ? 1 : 0,
    paaCoverage: sMap.get("paa_alignment")?.passed ? 1 : 0.1,
    attributionDensity: sMap.get("attribution_schema")?.passed ? 1 : 0.1,
  };
}

export function extractMissingSignals(
  page: PageGeoAnalysis | null,
): SignalId[] {
  if (!page) {
    return [
      "direct_answer_lead",
      "comparison_table",
      "numerical_density",
      "freshness_markers",
      "paa_alignment",
      "attribution_schema",
    ];
  }
  return page.signals.filter((s) => !s.passed).map((s) => s.id);
}
