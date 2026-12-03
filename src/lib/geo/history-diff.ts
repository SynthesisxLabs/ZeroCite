import { normalizeDomain } from "@/lib/parsers";
import type { AuditReportPayload, DomainMatrixRow } from "./types";

export type AnswerBoxChangeStatus =
  | "gained"
  | "lost"
  | "retained"
  | "changed_holder"
  | "unchanged_absent";

export type SurfaceCitationChangeStatus =
  | "gained_citation"
  | "lost_citation"
  | "retained"
  | "still_absent";

export interface SurfaceHistoryChange {
  surface: "Google Organic" | "Google AI Overview" | "Google AI Mode" | "ChatGPT";
  beforePresent: boolean;
  afterPresent: boolean;
  status: SurfaceCitationChangeStatus;
}

export interface AuditHistoryDiff {
  query: string;
  targetDomain: string | null;
  baselineAuditId: string;
  currentAuditId: string;
  baselineGeneratedAt: number;
  currentGeneratedAt: number;
  overlapBefore: number;
  overlapAfter: number;
  overlapDelta: number;
  targetCiteScoreBefore: number | null;
  targetCiteScoreAfter: number | null;
  targetCiteScoreDelta: number | null;
  targetSignalScoreBefore: number | null;
  targetSignalScoreAfter: number | null;
  targetSignalScoreDelta: number | null;
  targetAiSurfaceBefore: number;
  targetAiSurfaceAfter: number;
  targetAiSurfaceDelta: number;
  answerBoxChange: AnswerBoxChangeStatus;
  answerBoxBeforeDomain: string | null;
  answerBoxAfterDomain: string | null;
  perSurfaceChanges: SurfaceHistoryChange[];
  newHijackers: string[];
  resolvedHijackers: string[];
  regressionDetected: boolean;
  summary: string;
}

function findDomainRow(
  matrix: DomainMatrixRow[],
  targetDomain: string | null,
): DomainMatrixRow | null {
  if (!targetDomain) return null;
  const normalized = normalizeDomain(targetDomain);
  return matrix.find((row) => normalizeDomain(row.domain) === normalized) ?? null;
}

function classifySurfacePresence(
  beforePresent: boolean,
  afterPresent: boolean,
): SurfaceCitationChangeStatus {
  if (!beforePresent && afterPresent) return "gained_citation";
  if (beforePresent && !afterPresent) return "lost_citation";
  if (beforePresent && afterPresent) return "retained";
  return "still_absent";
}

function classifyAnswerBoxChange(
  beforeDomain: string | null,
  afterDomain: string | null,
): AnswerBoxChangeStatus {
  if (!beforeDomain && !afterDomain) return "unchanged_absent";
  if (!beforeDomain && afterDomain) return "gained";
  if (beforeDomain && !afterDomain) return "lost";
  if (beforeDomain === afterDomain) return "retained";
  return "changed_holder";
}

/**
 * Computes a structured before-vs-after citation, AEO, and CiteScore diff
 * between two audit snapshots of the same query.
 */
export function computeAuditHistoryDiff(
  baseline: AuditReportPayload,
  current: AuditReportPayload,
): AuditHistoryDiff {
  const rawTarget =
    current.targetDomain ??
    baseline.targetDomain ??
    current.topParadoxDomain?.domain ??
    baseline.topParadoxDomain?.domain ??
    null;
  const targetDomain = rawTarget ? normalizeDomain(rawTarget) : null;

  const baselineRow = findDomainRow(baseline.matrix, targetDomain);
  const currentRow = findDomainRow(current.matrix, targetDomain);

  const overlapBefore = baseline.overlapPercent;
  const overlapAfter = current.overlapPercent;
  const overlapDelta = overlapAfter - overlapBefore;

  const targetCiteScoreBefore =
    baseline.quantitativeMetrics?.targetCiteScore ??
    baseline.passageDiff.targetPage?.citeScore ??
    null;
  const targetCiteScoreAfter =
    current.quantitativeMetrics?.targetCiteScore ??
    current.passageDiff.targetPage?.citeScore ??
    null;
  const targetCiteScoreDelta =
    targetCiteScoreBefore !== null && targetCiteScoreAfter !== null
      ? targetCiteScoreAfter - targetCiteScoreBefore
      : null;

  const targetSignalScoreBefore =
    baseline.passageDiff.targetPage?.totalScore ?? null;
  const targetSignalScoreAfter =
    current.passageDiff.targetPage?.totalScore ?? null;
  const targetSignalScoreDelta =
    targetSignalScoreBefore !== null && targetSignalScoreAfter !== null
      ? targetSignalScoreAfter - targetSignalScoreBefore
      : null;

  const targetAiSurfaceBefore = baselineRow?.aiSurfaceCount ?? 0;
  const targetAiSurfaceAfter = currentRow?.aiSurfaceCount ?? 0;
  const targetAiSurfaceDelta = targetAiSurfaceAfter - targetAiSurfaceBefore;

  const answerBoxBeforeDomain = baseline.answerBox?.domain
    ? normalizeDomain(baseline.answerBox.domain)
    : null;
  const answerBoxAfterDomain = current.answerBox?.domain
    ? normalizeDomain(current.answerBox.domain)
    : null;
  const answerBoxChange = classifyAnswerBoxChange(
    answerBoxBeforeDomain,
    answerBoxAfterDomain,
  );

  const perSurfaceChanges: SurfaceHistoryChange[] = [
    {
      surface: "Google Organic",
      beforePresent: (baselineRow?.organicRank ?? null) !== null,
      afterPresent: (currentRow?.organicRank ?? null) !== null,
      status: classifySurfacePresence(
        (baselineRow?.organicRank ?? null) !== null,
        (currentRow?.organicRank ?? null) !== null,
      ),
    },
    {
      surface: "Google AI Overview",
      beforePresent: Boolean(baselineRow?.aiOverviewCited),
      afterPresent: Boolean(currentRow?.aiOverviewCited),
      status: classifySurfacePresence(
        Boolean(baselineRow?.aiOverviewCited),
        Boolean(currentRow?.aiOverviewCited),
      ),
    },
    {
      surface: "Google AI Mode",
      beforePresent: Boolean(baselineRow?.aiModeCited),
      afterPresent: Boolean(currentRow?.aiModeCited),
      status: classifySurfacePresence(
        Boolean(baselineRow?.aiModeCited),
        Boolean(currentRow?.aiModeCited),
      ),
    },
    {
      surface: "ChatGPT",
      beforePresent: Boolean(baselineRow?.chatGptMentioned),
      afterPresent: Boolean(currentRow?.chatGptMentioned),
      status: classifySurfacePresence(
        Boolean(baselineRow?.chatGptMentioned),
        Boolean(currentRow?.chatGptMentioned),
      ),
    },
  ];

  const beforeHijackers = new Set(
    baseline.matrix
      .filter((r) => r.isForumHijacker)
      .map((r) => normalizeDomain(r.domain)),
  );
  const afterHijackers = new Set(
    current.matrix
      .filter((r) => r.isForumHijacker)
      .map((r) => normalizeDomain(r.domain)),
  );
  const newHijackers = [...afterHijackers].filter((d) => !beforeHijackers.has(d));
  const resolvedHijackers = [...beforeHijackers].filter(
    (d) => !afterHijackers.has(d),
  );

  const lostAnyAiSurface = perSurfaceChanges.some(
    (s) => s.surface !== "Google Organic" && s.status === "lost_citation",
  );
  const regressionDetected =
    targetAiSurfaceDelta < 0 ||
    lostAnyAiSurface ||
    (targetCiteScoreDelta !== null && targetCiteScoreDelta < 0) ||
    answerBoxChange === "lost";

  const parts: string[] = [];
  if (targetDomain) {
    if (targetAiSurfaceDelta > 0) {
      parts.push(
        `${targetDomain} gained +${targetAiSurfaceDelta} AI surface citation(s) (${targetAiSurfaceBefore}/3 -> ${targetAiSurfaceAfter}/3).`,
      );
    } else if (targetAiSurfaceDelta < 0) {
      parts.push(
        `${targetDomain} lost ${Math.abs(targetAiSurfaceDelta)} AI surface citation(s) (${targetAiSurfaceBefore}/3 -> ${targetAiSurfaceAfter}/3).`,
      );
    } else {
      parts.push(
        `${targetDomain} held steady at ${targetAiSurfaceAfter}/3 AI surface citations.`,
      );
    }
  }
  if (targetCiteScoreDelta !== null && targetCiteScoreDelta !== 0) {
    const sign = targetCiteScoreDelta > 0 ? "+" : "";
    parts.push(
      `CiteScore ${sign}${targetCiteScoreDelta} (${targetCiteScoreBefore} -> ${targetCiteScoreAfter}/100).`,
    );
  }
  if (answerBoxChange === "gained") {
    parts.push(`AEO Answer Box appeared (${answerBoxAfterDomain ?? "unknown"}).`);
  } else if (answerBoxChange === "lost") {
    parts.push(`AEO Answer Box disappeared (was ${answerBoxBeforeDomain ?? "unknown"}).`);
  }

  return {
    query: current.query,
    targetDomain,
    baselineAuditId: baseline.auditId,
    currentAuditId: current.auditId,
    baselineGeneratedAt: baseline.generatedAt,
    currentGeneratedAt: current.generatedAt,
    overlapBefore,
    overlapAfter,
    overlapDelta,
    targetCiteScoreBefore,
    targetCiteScoreAfter,
    targetCiteScoreDelta,
    targetSignalScoreBefore,
    targetSignalScoreAfter,
    targetSignalScoreDelta,
    targetAiSurfaceBefore,
    targetAiSurfaceAfter,
    targetAiSurfaceDelta,
    answerBoxChange,
    answerBoxBeforeDomain,
    answerBoxAfterDomain,
    perSurfaceChanges,
    newHijackers,
    resolvedHijackers,
    regressionDetected,
    summary: parts.join(" ") || "No citation or CiteScore changes detected.",
  };
}
