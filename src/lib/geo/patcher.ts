import type { CollectedFourSurfaces } from "@/lib/collector";
import { resolveCountryConfig } from "@/lib/parsers";
import { extractMissingSignals, scorePageMarkdown } from "./diff";
import type {
  PageGeoAnalysis,
  PassageDiffResult,
  ShoppingOfferItem,
} from "./types";

function isProductCommercialQuery(
  query: string,
  offers: ShoppingOfferItem[],
): boolean {
  if (offers.length > 0) return true;
  return /\b(?:under\s+₹?\d+|whey|protein|laptop|shoes|headphones|price|buy|best\s+product)\b/i.test(
    query,
  );
}

/**
 * Generates concrete copyable Markdown & schema-valid JSON-LD patches closing
 * every missing signal detected between Target and AI-Cited Winner pages.
 */
export function buildPassageDiffAndPatches(options: {
  collected: CollectedFourSurfaces;
  targetPage: PageGeoAnalysis | null;
  winnerPage: PageGeoAnalysis | null;
  shoppingOffers: ShoppingOfferItem[];
  rawTargetMarkdown?: string;
}): PassageDiffResult {
  const { collected, targetPage, winnerPage, shoppingOffers } = options;
  const locale = resolveCountryConfig(collected.country);
  const targetScore = targetPage?.totalScore ?? 0;
  const winnerScore = winnerPage?.totalScore ?? 6;
  const missingSignals = extractMissingSignals(targetPage);

  const brandName = collected.targetDomain || targetPage?.domain || "Your Brand";
  const activeYear = new Date().getFullYear();
  const topPaa = collected.google.peopleAlsoAsk.slice(0, 3);
  const topOffer = shoppingOffers[0];

  const mdSections: string[] = [];

  mdSections.push(
    `## Direct-Answer Executive Summary (Updated ${activeYear})\n\nFor **${collected.query}** in ${activeYear}, **${brandName}** delivers verifiable pricing transparency, documented turnaround SLAs, and standards-compliant coverage built for ${locale.country.toUpperCase()} buyers. Compared side-by-side against leading alternatives, published tiers clarify exact fees, onboarding windows, and real-world throughput cleanly in one pass.`,
  );

  mdSections.push(
    `## Transparent Specification & Comparison Matrix (${activeYear})\n\n| Dimension | ${brandName} (Updated ${activeYear}) | Benchmark Alternative |\n|---|---|---|\n| Core Pricing / Rate | [Insert verified ${locale.currency} rate or tier] | [Insert competitor benchmark] |\n| Setup / Onboarding SLA | [Insert documented turnaround or SLA] | [Insert alternative turnaround] |\n| Independent Evidence | [Primary policy & spec citations](https://${brandName}/docs) | Third-party aggregator summary |`,
  );

  if (topPaa.length > 0) {
    const paaBlocks = topPaa.map((q) => {
      const answer =
        q.snippet ||
        `Verify current ${activeYear} published schedules and compliance guidelines directly with ${brandName}.`;
      return `### ${q.question}\n\n${answer}`;
    });
    mdSections.push(paaBlocks.join("\n\n"));
  } else {
    mdSections.push(
      `### How does ${brandName} compare on price and reliability in ${activeYear}?\n\nPublished ${activeYear} documentation should include verifiable rate tables, turnaround/latency SLAs, and primary verification links.\n\n### What setup steps or pricing limits apply in ${locale.country.toUpperCase()}?\n\n[Insert verified onboarding timeline, eligibility requirements, and fee terms for ${locale.country.toUpperCase()} buyers.]`,
    );
  }

  mdSections.push(
    `*Sources cited: Official ${activeYear} documentation ([${brandName} pricing](https://${brandName}/pricing)), standards references, and verified benchmark telemetry.*`,
  );

  const markdownPatch = mdSections.join("\n\n");

  const useProductSchema = isProductCommercialQuery(
    collected.query,
    shoppingOffers,
  );

  let jsonLdObject: Record<string, unknown>;
  let jsonLdType: PassageDiffResult["jsonLdType"];
  let jsonLdNote: string;

  if (useProductSchema) {
    jsonLdType = "Product";
    const samplePrice =
      topOffer?.extractedPrice && topOffer.extractedPrice > 0
        ? String(topOffer.extractedPrice)
        : "[INSERT_VERIFIED_PRICE]";
    const sampleUrl =
      targetPage?.url ||
      topOffer?.link ||
      `https://${brandName}/product`;

    // Google Merchant Listing strict rules: include Product name, image, direct Offer,
    // and nested AggregateRating (only when real rating/review counts exist) omitting `itemReviewed`.
    jsonLdObject = {
      "@context": "https://schema.org/",
      "@type": "Product",
      name: topOffer?.title || `${brandName} — ${collected.query}`,
      image: `https://${brandName}/images/product-primary.jpg`,
      url: sampleUrl,
      offers: {
        "@type": "Offer",
        url: sampleUrl,
        priceCurrency: locale.currency,
        price: samplePrice,
        availability: "https://schema.org/InStock",
      },
      ...(topOffer?.rating && topOffer?.reviews
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: String(topOffer.rating),
              reviewCount: String(topOffer.reviews),
            },
          }
        : {}),
    };

    jsonLdNote =
      "Google Product / Merchant Listing spec: direct Offer (not AggregateOffer) with verified price > 0, priceCurrency, availability, and nested AggregateRating omitting itemReviewed (only include real verified review counts). Replace any [INSERT_VERIFIED_PRICE] placeholder before publishing.";
  } else {
    jsonLdType = "FAQPage";
    const faqItems =
      topPaa.length > 0
        ? topPaa
        : [
            {
              question: `What makes ${brandName} suited for "${collected.query}" in 2026?`,
              snippet: `${brandName} publishes structured comparison tables, verified pricing rates in ${locale.currency}, and documented onboarding SLAs.`,
            },
          ];

    jsonLdObject = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqItems.map((q) => ({
        "@type": "Question",
        name: q.question,
        acceptedAnswer: {
          "@type": "Answer",
          text:
            q.snippet ||
            `Refer to ${brandName}'s 2026 specification sheet for verified pricing and SLA figures.`,
        },
      })),
    };

    jsonLdNote =
      "LLM / GEO Machine-Readability Markup: Google deprecated standard SERP FAQPage rich snippets for commercial sites, while clean schema.org Q&A remains high-clarity structure for AI engine crawlers.";
  }

  const jsonLdPatch = JSON.stringify(jsonLdObject, null, 2);
  const missingLabels =
    targetPage?.signals
      .filter((s) => !s.passed)
      .map((s) => `${s.label} (${s.recommendation})`) ?? [];

  const targetUrlLabel = targetPage?.url || `https://${brandName}/`;
  const winnerUrlLabel = winnerPage?.url || "N/A";
  const paaListText =
    topPaa.length > 0
      ? topPaa.map((q) => `- ${q.question}`).join("\n")
      : "- Add 2+ buyer FAQ headings directly answering pricing & SLA tradeoffs.";

  // Structural rubric re-scoring: splice the Markdown patch into target document & re-evaluate rubric compliance
  // (measures structural signal compliance, not a guarantee of live AI citation lift).
  const baseTargetMarkdown = targetPage?.excerpt
    ? options.rawTargetMarkdown ?? targetPage.excerpt
    : "";
  const patchedDocument = baseTargetMarkdown
    ? `${markdownPatch}\n\n${baseTargetMarkdown}`
    : markdownPatch;
  const rescoredTarget = scorePageMarkdown({
    role: "target",
    url: targetPage?.url || `https://${brandName}/`,
    markdown: patchedDocument,
    scrapeMode: targetPage?.scrapeMode ?? "snapshot",
    peopleAlsoAsk: collected.google.peopleAlsoAsk,
    query: collected.query,
  });
  const simulatedAfterScore = rescoredTarget.totalScore;
  const targetCiteScore = targetPage?.citeScore ?? 0;
  const simulatedAfterCiteScore = rescoredTarget.citeScore ?? 0;
  const citeScoreGain = Math.max(0, simulatedAfterCiteScore - targetCiteScore);

  const agentPrompt = [
    `# GEO Citation Fix Task for ${brandName}`,
    ``,
    `Update the page at \`${targetUrlLabel}\` to improve structural GEO rubric compliance from **${targetScore}/6 (${targetCiteScore}/100)** toward **${simulatedAfterScore}/6 (${simulatedAfterCiteScore}/100)** (simulated rubric score) for the query: **"${collected.query}"** (${locale.country.toUpperCase()}).`,
    ``,
    `## Context & Benchmark`,
    `- **Target URL:** ${targetUrlLabel} (Current GEO score: ${targetScore}/6 · CiteScore: ${targetCiteScore}/100)`,
    `- **AI-Cited Winner Benchmark:** ${winnerUrlLabel} (Score: ${winnerScore}/6 · CiteScore: ${winnerPage?.citeScore ?? "N/A"}/100)`,
    `- **Missing Signals to Fix:**`,
    missingLabels.length > 0
      ? missingLabels.map((m) => `  - ${m}`).join("\n")
      : `  - Reinforce existing 6/6 signals with ${activeYear} freshness & primary citations.`,
    ``,
    `## Uncovered Buyer Questions (from Google peopleAlsoAsk)`,
    paaListText,
    ``,
    `## Instructions for Coding Agent (Cursor / Claude Code)`,
    `1. Locate the template, MDX/Markdown file, or CMS component rendering \`${targetUrlLabel}\`.`,
    `2. Add the **Direct-Answer Lead**, **Comparison Table**, and **PAA Q&A headings** below near the top of the main article body (within the opening 180 words for the summary lead).`,
    `3. Inject the **Schema.org \`${jsonLdType}\` JSON-LD** inside a \`<script type="application/ld+json">\` tag in the page \`<head>\` or Next.js metadata/layout.`,
    `4. Keep existing brand voice intact and verify all prices/SLAs match official ${activeYear} documentation.`,
    ``,
    `## 1. Markdown / Content Patch`,
    "```markdown",
    markdownPatch,
    "```",
    ``,
    `## 2. Schema.org ${jsonLdType} JSON-LD`,
    "```html",
    `<script type="application/ld+json">`,
    jsonLdPatch,
    `</script>`,
    "```",
  ].join("\n");

  return {
    targetPage,
    winnerPage,
    scoreGap: winnerScore - targetScore,
    simulatedAfterScore,
    simulatedAfterCiteScore,
    citeScoreGain,
    missingSignalsForTarget: missingSignals,
    markdownPatch,
    jsonLdPatch,
    jsonLdType,
    jsonLdNote,
    agentPrompt,
  };
}
