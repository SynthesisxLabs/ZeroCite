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

/**
 * Runs deterministic 6-signal GEO passage analysis on extracted Markdown
 * calibrated against arXiv:2311.09735 and chunk-retrieval benchmarks.
 */
export function scorePageMarkdown(options: {
  role: "target" | "winner";
  url: string;
  markdown: string;
  scrapeMode: PageGeoAnalysis["scrapeMode"];
  peopleAlsoAsk: PeopleAlsoAskItem[];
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

  // 1. Direct-Answer Lead (35-80 word declarative paragraph within opening 180 words).
  const matchingLead = openingProse.find((p) => {
    const wc = countWords(p);
    return wc >= 30 && wc <= 85;
  });
  const s1Passed = Boolean(matchingLead);

  // 2. Structured Comparison Table (Markdown pipe table >= 3 rows or HTML table).
  const tableRows = markdown
    .split("\n")
    .filter((line) => /^\s*\|.+\|\s*$/.test(line) && !/^\s*\|[\s:-]+\|/.test(line));
  const hasHtmlTable = /<table[\s>][\s\S]*?<tr[\s>][\s\S]*?<tr[\s>]/i.test(markdown);
  const s2Passed = tableRows.length >= 3 || hasHtmlTable;

  // 3. Numerical & Price Density (>= 6 distinct quantitative tokens per 500 words).
  const quantMatches =
    markdown.match(
      /(?:₹|\$|€|£)?\d+(?:[.,]\d+)?(?:\s?(?:%|ms|s|g|kg|hrs?|hours?|days?|cr|credits?|T\+\d|X|K|M))?/gi,
    ) ?? [];
  const filteredQuant = quantMatches.filter(
    (tok) => !/^202[0-6]$/.test(tok), // separate year tokens from numerical density
  );
  const densityPer500 =
    totalWords > 0 ? Math.round((filteredQuant.length / Math.max(totalWords, 120)) * 500) : 0;
  const s3Passed = filteredQuant.length >= 6 && densityPer500 >= 6;

  // 4. Freshness & Temporal Markers (2025/2026 or Updated markers).
  const freshnessMatch = markdown.match(
    /\b(?:2025|2026|updated\s+(?:in\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|latest\s+(?:circular|pricing|2026))\b/i,
  );
  const s4Passed = Boolean(freshnessMatch);

  // 5. PAA Question Alignment (headings intersecting >= 2 PAA questions, or >=2 question-form headings).
  const headings = markdown
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^#{2,3}\s+/.test(line))
    .map((line) => line.replace(/^#{2,3}\s+/, ""));

  let matchedPaaCount = 0;
  if (options.peopleAlsoAsk.length > 0) {
    for (const paa of options.peopleAlsoAsk) {
      const qTokens = tokenizeKeywords(paa.question);
      const hit = headings.some((h) => {
        const hTokens = new Set(tokenizeKeywords(h));
        let overlap = 0;
        for (const tok of qTokens) {
          if (hTokens.has(tok)) overlap += 1;
        }
        return overlap >= 2;
      });
      if (hit) matchedPaaCount += 1;
    }
  } else {
    matchedPaaCount = headings.filter((h) => h.includes("?")).length;
  }
  const requiredPaa = options.peopleAlsoAsk.length === 1 ? 1 : 2;
  const s5Passed = matchedPaaCount >= requiredPaa;

  // 6. Attribution & Schema Readiness (sources cited / authority markers / schema metadata cues).
  const attributionMatch = markdown.match(
    /(?:sources?\s+cited|according\s+to|verified\s+against|per\s+the\b|RBI|NPCI|FSSAI|NABL|Eurofins|application\/ld\+json|schema\.org|https?:\/\/)/i,
  );
  const s6Passed = Boolean(attributionMatch);

  const signals: SignalScoreDetail[] = [
    {
      id: "direct_answer_lead",
      label: "Direct-Answer Lead (35–80w)",
      passed: s1Passed,
      points: s1Passed ? 1 : 0,
      evidence: matchingLead
        ? `Found ${countWords(matchingLead)}-word lead answer in opening 180 words.`
        : "Opening 180 words lack a self-contained 35–80 word declarative verdict paragraph.",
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
      evidence: `${filteredQuant.length} concrete figures (~${densityPer500}/500 words).`,
      recommendation:
        "Replace vague adjectives with concrete ₹/$ rates, % fees, SLAs, or measured specs (arXiv:2311.09735).",
    },
    {
      id: "freshness_markers",
      label: "2025/2026 Freshness Markers",
      passed: s4Passed,
      points: s4Passed ? 1 : 0,
      evidence: freshnessMatch
        ? `Matched marker "${freshnessMatch[0]}".`
        : "Zero explicit 2025/2026 or Updated date markers found.",
      recommendation:
        "Include explicit 'Updated 2026' heading date and current-year policy/pricing references.",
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
        ? `Detected attribution/evidence marker ("${attributionMatch[0]}").`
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
    signals,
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
