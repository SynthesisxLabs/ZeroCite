"use client";

import {
  RiBarChartBoxLine,
  RiFileTextLine,
  RiRadarLine,
  RiSparkling2Line,
} from "@remixicon/react";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import type { AuditReportPayload } from "@/lib/geo/types";

interface BoardOverviewPanelProps {
  report: AuditReportPayload | null;
  aiCitationsCount: number;
  activeAiSurfaceCount: number;
  rivalAiCount: number;
  organicRank: number | null;
  targetScore: number;
  activeScope: string;
}

export function BoardOverviewPanel({
  report,
  aiCitationsCount,
  activeAiSurfaceCount,
  rivalAiCount,
  organicRank,
  targetScore,
  activeScope,
}: BoardOverviewPanelProps) {
  const citeScore = report?.quantitativeMetrics?.targetCiteScore;
  const citeScoreValue =
    citeScore !== null && citeScore !== undefined
      ? `${citeScore}/100`
      : report?.quantitativeMetrics?.targetScrapeError
        ? "Unreachable"
        : "0/100";

  const answerBox = report?.answerBox ?? null;
  const targetDomain = report?.targetDomain?.toLowerCase() ?? "";
  const boxDomain = answerBox?.domain?.toLowerCase() ?? "";
  const targetOwnsBox = Boolean(
    targetDomain && boxDomain && boxDomain === targetDomain,
  );

  const stats: Stat[] = [
    {
      icon: RiFileTextLine,
      label: "AI Citations Won",
      value: `${aiCitationsCount}/${activeAiSurfaceCount}`,
      delta: `${rivalAiCount} ${activeScope === "compare" ? "rival" : "leader"} hits`,
      deltaColor: aiCitationsCount > 0 ? "lime" : "rose",
      tone: "blue",
      caption: "Across AIO, AI Mode & ChatGPT",
      hint: "How many live AI answer surfaces currently cite or mention your target domain.",
    },
    {
      icon: RiBarChartBoxLine,
      label: "Cross-Engine Overlap",
      value: `${report?.overlapPercent ?? 0}%`,
      delta: organicRank ? `Rank #${organicRank}` : "Unranked",
      deltaColor: organicRank && organicRank <= 3 ? "lime" : "neutral",
      tone: "orange",
      caption: "Google Organic vs AI overlap",
      hint: "Percentage of top organic domains also cited inside AI surfaces.",
    },
    {
      icon: RiRadarLine,
      label: "CiteScore · Passage Fit",
      value: citeScoreValue,
      delta: `${targetScore}/6 signals`,
      deltaColor: targetScore >= 4 ? "lime" : targetScore >= 2 ? "neutral" : "rose",
      tone: "purple",
      caption: `+${report?.passageDiff.citeScoreGain ?? 0} simulated lift`,
      hint: "Structural GEO rubric score across 6 citation signals.",
    },
    {
      icon: RiSparkling2Line,
      label: "AEO Answer Box",
      value: answerBox ? (targetOwnsBox ? "Target Won" : "Captured") : "None",
      delta: answerBox ? (boxDomain || "Position 0") : "Open slot",
      deltaColor: targetOwnsBox ? "lime" : answerBox ? "rose" : "neutral",
      tone: "emerald",
      caption: "Google Search Featured Snippet",
      hint: "Extracted from Google Search answer_box / featured_snippet at 0 extra credits.",
    },
  ];

  return <StatCards variant="footer" columns={4} stats={stats} />;
}
