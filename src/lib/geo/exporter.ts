import type { AuditReportPayload } from "./types";

/**
 * Serializes a complete AuditReportPayload into a portable Markdown dossier.
 */
export function buildExportedMarkdownReport(
  report: Omit<AuditReportPayload, "exportedMarkdown">,
): string {
  const lines: string[] = [];
  lines.push(`# ZeroCite GEO Audit Dossier: "${report.query}"`);
  lines.push("");
  lines.push(
    `- **Execution Mode:** ${report.mode === "live" ? "Live Scrapingdog API" : "Offline Cached Snapshot"}`,
  );
  lines.push(
    `- **Audit Scope:** ${
      report.auditScope === "query"
        ? "Query-Only Landscape Discovery (0 domains)"
        : report.auditScope === "single"
          ? "Single Website Audit (Auto AI Leader)"
          : "Head-to-Head Two-Website Comparison"
    }`,
  );
  lines.push(`- **Region / Country:** \`${report.country.toUpperCase()}\``);
  if (report.targetDomain) {
    lines.push(`- **Target Domain:** \`${report.targetDomain}\``);
  }
  if (report.competitorDomain) {
    lines.push(`- **Competitor Domain:** \`${report.competitorDomain}\``);
  }
  lines.push(`- **Cross-Engine Citation Overlap:** **${report.overlapPercent}%**`);
  if (report.quantitativeMetrics) {
    const q = report.quantitativeMetrics;
    lines.push(
      `- **Quantitative Visibility:** Target CiteScore **${q.targetCiteScore ?? "N/A"}/100** (${q.targetPawcPercent}% PAWC, ${q.targetMrr} MRR) vs Winner CiteScore **${q.winnerCiteScore ?? "N/A"}/100** (${q.winnerPawcPercent}% PAWC, ${q.winnerMrr} MRR)`,
    );
  }
  lines.push(
    `- **Estimated Live Credits Consumed:** **${report.totalEstimatedCredits} cr** *(Cache Saved: ${report.totalCacheSavedCredits} cr)*`,
  );
  lines.push("");

  if (report.topParadoxDomain) {
    lines.push("## Paradox Diagnosis");
    lines.push(
      `Domain \`${report.topParadoxDomain.domain}\` ranks **#${report.topParadoxDomain.organicRank ?? "N/A"} organically** yet holds **${report.topParadoxDomain.aiSurfaceCount}/3 AI citations** across AI Overview, AI Mode, and ChatGPT.`,
    );
    lines.push("");
  }

  lines.push("## 4-Surface Divergence Matrix");
  lines.push("");
  lines.push("| Domain | Organic Rank | AI Overview | AI Mode | ChatGPT | Tag |");
  lines.push("|---|---|---|---|---|---|");
  for (const row of report.matrix.slice(0, 12)) {
    lines.push(
      `| ${row.domain} | ${row.organicRank ? `#${row.organicRank}` : "—"} | ${row.aiOverviewCited ? "Cited" : "No"} | ${row.aiModeCited ? "Cited" : "No"} | ${row.chatGptMentioned ? "Mentioned" : "No"} | ${row.statusTag} |`,
    );
  }
  lines.push("");

  if (report.forums.length > 0) {
    lines.push("## Community Consensus Hijackers (`discussion_and_forums`)");
    for (const f of report.forums) {
      lines.push(`- **${f.source}:** [${f.title}](${f.link})`);
    }
    lines.push("");
  }

  if (report.passageDiff.targetPage) {
    lines.push(
      `## 6-Signal Passage Diff (${report.passageDiff.targetPage.totalScore}/6 -> ${report.passageDiff.simulatedAfterScore}/6 Simulated)`,
    );
    lines.push(`- **Target URL:** ${report.passageDiff.targetPage.url}`);
    if (report.passageDiff.winnerPage) {
      lines.push(
        `- **AI Winner URL:** ${report.passageDiff.winnerPage.url} (${report.passageDiff.winnerPage.totalScore}/6)`,
      );
    }
    lines.push("");
  }

  lines.push("## Recommended Markdown Patch");
  lines.push("");
  lines.push(report.passageDiff.markdownPatch);
  lines.push("");
  lines.push(`## Recommended ${report.passageDiff.jsonLdType} JSON-LD Patch`);
  lines.push("");
  lines.push("```json");
  lines.push(report.passageDiff.jsonLdPatch);
  lines.push("```");
  lines.push("");
  lines.push(`> ${report.passageDiff.jsonLdNote}`);

  return lines.join("\n");
}
