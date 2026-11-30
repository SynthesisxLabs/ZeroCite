import fs from "node:fs";
import path from "node:path";
import type { CollectedFourSurfaces } from "./collector";
import {
  normalizeDomain,
  parseAiMode,
  parseAiOverview,
  parseChatGpt,
  parseGoogleSearch,
  resolveCountryConfig,
} from "./parsers";
import type { SurfaceExecutionMeta } from "./geo/types";

export interface DemoSnapshotRecord {
  id: string;
  label: string;
  query: string;
  country: "in" | "us" | "uk";
  targetDomain: string;
  competitorDomain?: string;
  raw: {
    google: unknown;
    aiOverview: unknown;
    aiMode: unknown;
    chatGpt: unknown;
    targetMarkdown: { url: string; content: string };
    winnerMarkdown: { url: string; content: string };
  };
}

function getSnapshotsPath(): string {
  return path.join(process.cwd(), "data", "demo-snapshots.json");
}

/**
 * Loads all offline demo snapshots from data/demo-snapshots.json safely.
 */
export function loadDemoSnapshots(): DemoSnapshotRecord[] {
  const filePath = getSnapshotsPath();
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as DemoSnapshotRecord[]) : [];
  } catch {
    return [];
  }
}

/**
 * Finds the best matching offline snapshot by query & country.
 */
export function findMatchingDemoSnapshot(
  query: string,
  country?: string,
): DemoSnapshotRecord | null {
  const snapshots = loadDemoSnapshots();
  if (snapshots.length === 0) return null;

  const cleanQuery = query.trim().toLowerCase();
  const locale = resolveCountryConfig(country);

  const exact = snapshots.find(
    (s) =>
      s.query.trim().toLowerCase() === cleanQuery &&
      s.country === locale.country,
  );
  if (exact) return exact;

  const queryMatch = snapshots.find(
    (s) => s.query.trim().toLowerCase() === cleanQuery,
  );
  if (queryMatch) return queryMatch;

  return snapshots.find((s) =>
    s.query.toLowerCase().includes(cleanQuery) ||
    cleanQuery.includes(s.query.toLowerCase()),
  ) ?? null;
}

/**
 * Hydrates a stored DemoSnapshotRecord through the exact same live parsers
 * used in production so cached and live paths never diverge.
 */
export function hydrateSnapshotIntoCollected(
  snapshot: DemoSnapshotRecord,
  overrideTarget?: string,
  overrideCompetitor?: string,
): CollectedFourSurfaces {
  const parsedGoogle = parseGoogleSearch(snapshot.raw.google);
  const aiOverview = parseAiOverview(snapshot.raw.aiOverview);
  const aiMode = parseAiMode(snapshot.raw.aiMode);

  const targetDomain = normalizeDomain(
    overrideTarget !== undefined ? overrideTarget : snapshot.targetDomain,
  );
  const competitorDomain = normalizeDomain(
    overrideCompetitor !== undefined
      ? overrideCompetitor
      : snapshot.competitorDomain,
  );

  const candidateDomains = Array.from(
    new Set(
      [
        targetDomain,
        competitorDomain,
        ...parsedGoogle.organicResults.map((r) => r.domain),
        ...aiOverview.references.map((r) => r.domain),
        ...aiMode.references.map((r) => r.domain),
        ...parsedGoogle.discussionAndForums.map((f) => f.domain),
      ].filter(Boolean),
    ),
  );

  const chatGpt = parseChatGpt(snapshot.raw.chatGpt, candidateDomains);

  const surfacesMeta: SurfaceExecutionMeta[] = [
    {
      surface: "google",
      endpoint: "/google (snapshot)",
      status: "OK",
      httpStatus: 200,
      cacheHit: true,
      estimatedCredits: 0,
      latencyMs: 2,
    },
    {
      surface: "ai_overview",
      endpoint: "/google/ai_overview (snapshot)",
      status:
        aiOverview.answerText || aiOverview.references.length > 0
          ? "OK"
          : "NOT_PRESENT",
      httpStatus: 200,
      cacheHit: true,
      estimatedCredits: 0,
      latencyMs: 1,
    },
    {
      surface: "ai_mode",
      endpoint: "/google/ai_mode (snapshot)",
      status: "OK",
      httpStatus: 200,
      cacheHit: true,
      estimatedCredits: 0,
      latencyMs: 2,
    },
    {
      surface: "chatgpt",
      endpoint: "/chatgpt (snapshot)",
      status: "OK",
      httpStatus: 200,
      cacheHit: true,
      estimatedCredits: 0,
      latencyMs: 2,
    },
  ];

  return {
    query: snapshot.query,
    country: snapshot.country,
    targetDomain,
    competitorDomain,
    google: parsedGoogle,
    aiOverview,
    aiMode,
    chatGpt,
    surfacesMeta,
    rawPayloads: {
      google: snapshot.raw.google,
      aiOverview: snapshot.raw.aiOverview,
      aiMode: snapshot.raw.aiMode,
      chatGpt: snapshot.raw.chatGpt,
    },
  };
}
