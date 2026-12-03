import { afterEach, describe, expect, it } from "vitest";
import { resetStoreForTests } from "@/lib/db";
import {
  buildDivergenceMatrix,
  buildPassageDiffAndPatches,
  buildRivalScorecard,
  executeAuditPipeline,
  scorePageMarkdown,
} from "@/lib/geo";
import { loadDemoSnapshots, hydrateSnapshotIntoCollected } from "@/lib/snapshots";

describe("ZeroCite GEO matrix, rival battle, 6-signal diff & JSON-LD patcher", () => {
  afterEach(() => {
    resetStoreForTests();
  });

  it("hydrates all 3 offline stage presets cleanly in <300ms with expected paradox, shopping, and rival outputs", async () => {
    const presets = [
      {
        query: "best payment gateway for Indian startups",
        expectedJsonLd: "FAQPage" as const,
        expectedRival: "cashfree.com",
      },
      {
        query: "best whey protein under 3000 in India",
        expectedJsonLd: "Product" as const,
        expectedRival: "avvatarindia.com",
      },
      {
        query: "best web scraping API for AI agents",
        expectedJsonLd: "FAQPage" as const,
        expectedRival: "brightdata.com",
      },
    ];

    for (const preset of presets) {
      const start = performance.now();
      const result = await executeAuditPipeline({
        query: preset.query,
        country: preset.query.includes("agents") ? "us" : "in",
        mode: "cached",
      });
      const elapsedMs = performance.now() - start;

      expect(result.ok).toBe(true);
      if (!result.ok) continue;

      expect(elapsedMs).toBeLessThan(300);
      expect(result.report.matrix.length).toBeGreaterThanOrEqual(3);
      expect(result.report.forums.length).toBeGreaterThanOrEqual(1);
      expect(result.report.passageDiff.jsonLdType).toBe(preset.expectedJsonLd);
      expect(result.report.rivalScorecard?.competitorDomain).toBe(
        preset.expectedRival,
      );
      expect(result.report.exportedMarkdown).toContain(preset.query);
    }
  });

  it("detects #1 Organic Paradox domain vs lower-ranked AI winner and Reddit forum hijacker", () => {
    const snapshots = loadDemoSnapshots();
    const saas = snapshots[0];
    expect(saas).toBeDefined();
    if (!saas) return;

    const collected = hydrateSnapshotIntoCollected(saas);
    const { matrix, topParadoxDomain, topAiWinnerDomain, overlapPercent } =
      buildDivergenceMatrix(collected);

    expect(topParadoxDomain?.domain).toBe("razorpay.com");
    expect(topParadoxDomain?.organicRank).toBe(1);
    expect(topParadoxDomain?.aiSurfaceCount).toBe(0);
    expect(topParadoxDomain?.statusTag).toBe("PARADOX");

    expect(["cashfree.com", "cleartax.in"]).toContain(topAiWinnerDomain?.domain);
    const redditRow = matrix.find((r) => r.domain === "reddit.com");
    expect(redditRow?.isForumHijacker).toBe(true);
    expect(redditRow?.statusTag).toBe("FORUM_HIJACKER");
    expect(overlapPercent).toBeGreaterThan(0);

    const scorecard = buildRivalScorecard(collected, matrix);
    expect(scorecard?.stolenSurfaces).toContain("Google AI Mode");
    expect(scorecard?.stolenSurfaces).toContain("ChatGPT");
  });

  it("scores target vs winner Markdown deterministically (0-6) across all 6 GEO signals", () => {
    const snapshots = loadDemoSnapshots();
    const saas = snapshots[0];
    if (!saas) return;

    const collected = hydrateSnapshotIntoCollected(saas);

    const targetAnalysis = scorePageMarkdown({
      role: "target",
      url: saas.raw.targetMarkdown.url,
      markdown: saas.raw.targetMarkdown.content,
      scrapeMode: "snapshot",
      peopleAlsoAsk: collected.google.peopleAlsoAsk,
    });

    const winnerAnalysis = scorePageMarkdown({
      role: "winner",
      url: saas.raw.winnerMarkdown.url,
      markdown: saas.raw.winnerMarkdown.content,
      scrapeMode: "snapshot",
      peopleAlsoAsk: collected.google.peopleAlsoAsk,
    });

    expect(targetAnalysis.totalScore).toBeLessThanOrEqual(2);
    expect(winnerAnalysis.totalScore).toBe(6);

    const diff = buildPassageDiffAndPatches({
      collected,
      targetPage: targetAnalysis,
      winnerPage: winnerAnalysis,
      shoppingOffers: [],
    });

    expect(diff.scoreGap).toBeGreaterThanOrEqual(4);
    expect(diff.simulatedAfterScore).toBeGreaterThanOrEqual(5);
    expect(diff.markdownPatch).toContain("|");
  });

  it("generates Google-compliant Product JSON-LD omitting itemReviewed inside nested AggregateRating", () => {
    const snapshots = loadDemoSnapshots();
    const protein = snapshots[1];
    if (!protein) return;

    const collected = hydrateSnapshotIntoCollected(protein);
    const diff = buildPassageDiffAndPatches({
      collected,
      targetPage: null,
      winnerPage: null,
      shoppingOffers: collected.aiMode.shoppingResults,
    });

    expect(diff.jsonLdType).toBe("Product");
    const json = JSON.parse(diff.jsonLdPatch) as Record<string, unknown>;
    expect(json["@type"]).toBe("Product");
    expect(json.name).toBeTruthy();
    expect(json.image).toBeTruthy();

    const offers = json.offers as Record<string, unknown>;
    expect(offers["@type"]).toBe("Offer");
    expect(offers.priceCurrency).toBe("INR");
    expect(Number(offers.price)).toBeGreaterThan(0);

    const rating = json.aggregateRating as Record<string, unknown>;
    expect(rating["@type"]).toBe("AggregateRating");
    expect(rating.itemReviewed).toBeUndefined();
    expect(rating.ratingValue).toBeTruthy();
    expect(rating.reviewCount).toBeTruthy();
  });

  it("handles missing AI Overview and zero ChatGPT links without throwing", () => {
    const snapshots = loadDemoSnapshots();
    const saas = snapshots[0];
    if (!saas) return;

    const collected = hydrateSnapshotIntoCollected(saas);
    collected.aiOverview = {
      answerText: "",
      references: [],
      shoppingResults: [],
      inlineImagesCount: 0,
      inlineVideosCount: 0,
    };
    collected.chatGpt = {
      assistantMarkdown: "",
      extractedUrls: [],
      extractedDomains: [],
      mentions: [],
    };

    const { matrix, overlapPercent } = buildDivergenceMatrix(collected);
    expect(matrix.length).toBeGreaterThan(0);
    expect(overlapPercent).toBeGreaterThanOrEqual(0);
  });

  it("supports 1-website single audit (auto AI leader) and query-only discovery without reverting to snapshot defaults", async () => {
    const singleResult = await executeAuditPipeline({
      query: "best payment gateway for Indian startups",
      auditScope: "single",
      targetDomain: "razorpay.com",
      competitorDomain: "",
      country: "in",
      mode: "cached",
    });

    expect(singleResult.ok).toBe(true);
    if (singleResult.ok) {
      expect(singleResult.report.auditScope).toBe("single");
      expect(singleResult.report.targetDomain).toBe("razorpay.com");
      expect(singleResult.report.competitorDomain).toBeUndefined();
      expect(singleResult.report.rivalScorecard?.benchmarkMode).toBe(
        "auto_ai_leader",
      );
      expect(singleResult.report.rivalScorecard?.competitorDomain).toBeTruthy();
      expect(singleResult.report.rivalScorecard?.competitorDomain).not.toBe(
        "razorpay.com",
      );
    }

    const queryResult = await executeAuditPipeline({
      query: "best payment gateway for Indian startups",
      auditScope: "query",
      targetDomain: "",
      competitorDomain: "",
      country: "in",
      mode: "cached",
    });

    expect(queryResult.ok).toBe(true);
    if (queryResult.ok) {
      expect(queryResult.report.auditScope).toBe("query");
      expect(queryResult.report.targetDomain).toBeUndefined();
      expect(queryResult.report.competitorDomain).toBeUndefined();
      expect(queryResult.report.rivalScorecard?.benchmarkMode).toBe(
        "query_discovery",
      );
      expect(queryResult.report.topAiWinnerDomain?.domain).toBeTruthy();
      expect(queryResult.report.matrix.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("ignores copyright footers and non-citation URLs while supporting HTML headings and short PAA in scorePageMarkdown", async () => {
    const { scorePageMarkdown } = await import("@/lib/geo/diff");

    const currentYear = new Date().getFullYear();
    const scored = scorePageMarkdown({
      role: "target",
      url: "https://example.com/pricing",
      markdown: [
        `<h2>How much does it cost?</h2>`,
        `Our platform charges 1.9% per transaction with 24h settlement and 99.9% uptime.`,
        `Visit [our blog](https://example.com/blog) or follow us on [X](https://x.com/example).`,
        `© ${currentYear} Example Inc. All rights reserved.`,
      ].join("\n\n"),
      scrapeMode: "snapshot",
      peopleAlsoAsk: [{ question: "How much?", snippet: "" }],
      query: "example pricing",
    });

    const s4 = scored.signals.find((s) => s.id === "freshness_markers");
    const s5 = scored.signals.find((s) => s.id === "paa_alignment");
    const s6 = scored.signals.find((s) => s.id === "attribution_schema");

    expect(s4?.passed).toBe(false);
    expect(s5?.passed).toBe(true);
    expect(s6?.passed).toBe(false);

    const withExternalCitation = scorePageMarkdown({
      role: "winner",
      url: "https://example.com/pricing",
      markdown: `According to [RBI Circular](https://rbi.org.in/circulars/2026), settlement is T+1.`,
      scrapeMode: "snapshot",
      peopleAlsoAsk: [],
      query: "example pricing",
    });
    expect(
      withExternalCitation.signals.find((s) => s.id === "attribution_schema")?.passed,
    ).toBe(true);
  });
});
