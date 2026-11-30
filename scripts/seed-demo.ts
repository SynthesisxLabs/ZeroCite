import fs from "node:fs";
import path from "node:path";
import {
  collectFourSurfacesLive,
  scrapeMarkdownPageWithFallback,
} from "../src/lib/collector";
import {
  buildDivergenceMatrix,
  executeAuditPipeline,
  selectTwoScrapeUrls,
} from "../src/lib/geo";
import {
  loadDemoSnapshots,
  type DemoSnapshotRecord,
} from "../src/lib/snapshots";

interface PresetSeedSpec {
  id: string;
  label: string;
  query: string;
  country: "in" | "us" | "uk";
  targetDomain: string;
  competitorDomain: string;
}

const PRESETS: PresetSeedSpec[] = [
  {
    id: "preset-payment-gateway-in",
    label: "Payment Gateways (IN) — SaaS Paradox",
    query: "best payment gateway for Indian startups",
    country: "in",
    targetDomain: "razorpay.com",
    competitorDomain: "cashfree.com",
  },
  {
    id: "preset-whey-protein-in",
    label: "Whey Protein ₹3000 (IN) — Product & AI Shopping Mode",
    query: "best whey protein under 3000 in India",
    country: "in",
    targetDomain: "muscleblaze.com",
    competitorDomain: "avvatarindia.com",
  },
  {
    id: "preset-scraping-api-agents",
    label: "Web Scraping API for AI Agents (Live Demo Target)",
    query: "best web scraping API for AI agents",
    country: "us",
    targetDomain: "scrapingdog.com",
    competitorDomain: "brightdata.com",
  },
];

function loadEnvLocal(): void {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf-8").split("\n");
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !process.env[key]) {
      process.env[key] = val;
    }
  }
}

function assertSnapshotContainsNoSecrets(jsonText: string): void {
  const apiKey = process.env.SCRAPINGDOG_API_KEY?.trim();
  if (apiKey && apiKey.length >= 8 && jsonText.includes(apiKey)) {
    throw new Error("Refusing to write demo-snapshots.json: leaked SCRAPINGDOG_API_KEY detected.");
  }
  if (/api_key=[a-z0-9]{10,}/i.test(jsonText)) {
    throw new Error("Refusing to write demo-snapshots.json: url query api_key pattern detected.");
  }
}

async function verifyOfflineSnapshots(): Promise<void> {
  const snapshots = loadDemoSnapshots();
  if (snapshots.length < PRESETS.length) {
    throw new Error(
      `Expected >= ${PRESETS.length} presets in data/demo-snapshots.json, found ${snapshots.length}.`,
    );
  }

  const rawText = JSON.stringify(snapshots);
  assertSnapshotContainsNoSecrets(rawText);

  for (const preset of PRESETS) {
    const started = performance.now();
    const res = await executeAuditPipeline({
      query: preset.query,
      country: preset.country,
      targetDomain: preset.targetDomain,
      competitorDomain: preset.competitorDomain,
      mode: "cached",
    });
    const elapsedMs = Math.round((performance.now() - started) * 10) / 10;
    if (!res.ok) {
      throw new Error(`Offline snapshot failed for "${preset.query}": ${res.error}`);
    }
    console.log(
      `[OK] ${preset.id} | ${elapsedMs}ms | matrix=${res.report.matrix.length} | overlap=${res.report.overlapPercent}% | diff=${res.report.passageDiff.targetPage?.totalScore ?? 0}/6->6/6`,
    );
  }
}

async function captureLiveSnapshots(): Promise<void> {
  const apiKey = process.env.SCRAPINGDOG_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "SCRAPINGDOG_API_KEY is missing. Add it to .env.local before running --live.",
    );
  }

  const captured: DemoSnapshotRecord[] = [];
  for (const spec of PRESETS) {
    console.log(`Collecting live snapshot for "${spec.query}" (${spec.country})...`);
    const collected = await collectFourSurfacesLive({
      query: spec.query,
      country: spec.country,
      targetDomain: spec.targetDomain,
      competitorDomain: spec.competitorDomain,
      sessionId: `seed-${spec.id}`,
      includeRaw: true,
    });

    const { topParadoxDomain, topAiWinnerDomain } = buildDivergenceMatrix(collected);
    const { targetUrl, winnerUrl } = selectTwoScrapeUrls(
      collected,
      topParadoxDomain,
      topAiWinnerDomain,
    );

    const [targetScraped, winnerScraped] = await Promise.all([
      targetUrl
        ? scrapeMarkdownPageWithFallback({ url: targetUrl, role: "target" })
        : Promise.resolve(null),
      winnerUrl
        ? scrapeMarkdownPageWithFallback({ url: winnerUrl, role: "winner" })
        : Promise.resolve(null),
    ]);

    const existing = loadDemoSnapshots().find((s) => s.id === spec.id);
    if (!existing) {
      throw new Error(`Missing baseline template for ${spec.id}`);
    }

    captured.push({
      ...existing,
      raw: {
        google: collected.rawPayloads?.google ?? existing.raw.google,
        aiOverview:
          collected.rawPayloads?.aiOverview ?? existing.raw.aiOverview,
        aiMode: collected.rawPayloads?.aiMode ?? existing.raw.aiMode,
        chatGpt: collected.rawPayloads?.chatGpt ?? existing.raw.chatGpt,
        targetMarkdown: targetScraped?.markdown
          ? { url: targetScraped.url, content: targetScraped.markdown }
          : existing.raw.targetMarkdown,
        winnerMarkdown: winnerScraped?.markdown
          ? { url: winnerScraped.url, content: winnerScraped.markdown }
          : existing.raw.winnerMarkdown,
      },
    });
  }

  const serialized = JSON.stringify(captured, null, 2);
  assertSnapshotContainsNoSecrets(serialized);
  fs.writeFileSync(
    path.join(process.cwd(), "data", "demo-snapshots.json"),
    `${serialized}\n`,
    "utf-8",
  );
  console.log(`Updated data/demo-snapshots.json cleanly for ${captured.length} presets.`);
}

async function main(): Promise<void> {
  loadEnvLocal();
  const isLive = process.argv.includes("--live");

  if (isLive) {
    await captureLiveSnapshots();
  }
  await verifyOfflineSnapshots();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
