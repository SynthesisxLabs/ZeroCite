import type { AuditReportPayload } from "@/lib/geo/types";

export interface AgentHandoffBundle {
  cursorMdc: string;
  claudeCode: string;
  antigravityMcpJson: string;
}

function summarizeMissingSignals(report: AuditReportPayload): string[] {
  return (
    report.passageDiff.targetPage?.signals
      .filter((s) => !s.passed)
      .map((s) => `- ${s.label}: ${s.recommendation}`) ?? [
      "- Target page scrape unavailable; apply full 6-signal GEO lead, comparison table, PAA FAQ, and Schema.org patch.",
    ]
  );
}

/**
 * Builds a ready-to-paste Cursor .cursor/rules/*.mdc file payload from an audit result.
 */
export function buildCursorMdcRule(report: AuditReportPayload): string {
  const targetDomain =
    report.targetDomain ?? report.topParadoxDomain?.domain ?? "your-domain.com";
  const targetScore = report.passageDiff.targetPage?.totalScore ?? 0;
  const winnerScore = report.passageDiff.winnerPage?.totalScore ?? 6;
  const missingList = summarizeMissingSignals(report).join("\n");

  return [
    "---",
    `description: ZeroCite GEO Citation Fix for "${report.query}" (${targetDomain})`,
    "globs: **/*.md, **/*.mdx, **/*.tsx, **/*.html",
    "alwaysApply: false",
    "---",
    "",
    `# ZeroCite GEO Gap Diagnostic — \`${targetDomain}\``,
    "",
    `- **Search Query:** "${report.query}" (\`${report.country.toUpperCase()}\`)`,
    `- **Paradox Status:** ${report.topParadoxDomain ? `${report.topParadoxDomain.domain} ranks #${report.topParadoxDomain.organicRank ?? "N/A"} organically with ${report.topParadoxDomain.aiSurfaceCount}/3 AI citations` : "Low AI citation coverage"}`,
    `- **Passage Signal Score:** Target \`${targetScore}/6\` vs AI Winner \`${winnerScore}/6\` (Simulated After Patch: \`${report.passageDiff.simulatedAfterScore}/6\`)`,
    "",
    "## Missing GEO Signals to Implement",
    missingList,
    "",
    "## Required Content Patch (Markdown)",
    report.passageDiff.markdownPatch,
    "",
    `## Required Structured Data (${report.passageDiff.jsonLdType} JSON-LD)`,
    "```json",
    report.passageDiff.jsonLdPatch,
    "```",
    "",
    `> ${report.passageDiff.jsonLdNote}`,
  ].join("\n");
}

/**
 * Builds a ready-to-paste CLAUDE.md / Claude Code task prompt.
 */
export function buildClaudeCodePrompt(report: AuditReportPayload): string {
  const targetDomain =
    report.targetDomain ?? report.topParadoxDomain?.domain ?? "your-domain.com";
  const missingList = summarizeMissingSignals(report).join("\n");
  const paaList = report.peopleAlsoAsk
    .slice(0, 5)
    .map((q) => `- ${q.question}`)
    .join("\n");

  return [
    `Update the landing page / documentation for \`${targetDomain}\` so AI search engines (Google AI Overviews, Google AI Mode, and ChatGPT) cite it for the query "${report.query}".`,
    "",
    "## Evidence from ZeroCite Audit",
    `- Target URL: ${report.passageDiff.targetPage?.url ?? "Not scraped yet"}`,
    `- AI-Cited Winner URL: ${report.passageDiff.winnerPage?.url ?? "N/A"}`,
    `- Target GEO Score: ${report.passageDiff.targetPage?.totalScore ?? 0}/6 -> Target Goal: ${report.passageDiff.simulatedAfterScore}/6`,
    `- Cross-Engine Overlap: ${report.overlapPercent}%`,
    "",
    "## Gaps Detected",
    missingList,
    ...(paaList ? ["", "## Uncovered Buyer Questions (People Also Ask)", paaList] : []),
    "",
    "## Implementation Instructions",
    "1. Add a concise 35-80 word direct-answer definitional lead inside the opening 180 words.",
    "2. Insert the verified Markdown comparison / specification table below:",
    "",
    report.passageDiff.markdownPatch,
    "",
    `3. Inject valid ${report.passageDiff.jsonLdType} Schema.org JSON-LD into the page <head> without altering unrelated copy:`,
    "```json",
    report.passageDiff.jsonLdPatch,
    "```",
    "",
    `Note: ${report.passageDiff.jsonLdNote}`,
  ].join("\n");
}

/**
 * Builds a structured MCP JSON handoff payload for Antigravity / MCP clients.
 */
export function buildAntigravityMcpPayload(report: AuditReportPayload): string {
  const payload = {
    protocol: "zerocite-agent-handoff/v1",
    tool: "zerocite_audit",
    inputs: {
      query: report.query,
      targetDomain: report.targetDomain ?? null,
      competitorDomain: report.competitorDomain ?? null,
      country: report.country,
      mode: report.mode,
    },
    diagnostics: {
      auditId: report.auditId,
      overlapPercent: report.overlapPercent,
      paradoxDomain: report.topParadoxDomain?.domain ?? null,
      paradoxOrganicRank: report.topParadoxDomain?.organicRank ?? null,
      paradoxAiCitations: report.topParadoxDomain?.aiSurfaceCount ?? null,
      aiWinnerDomain: report.topAiWinnerDomain?.domain ?? null,
      signalScore: {
        target: report.passageDiff.targetPage?.totalScore ?? null,
        winner: report.passageDiff.winnerPage?.totalScore ?? null,
        simulatedAfter: report.passageDiff.simulatedAfterScore,
      },
      missingSignals:
        report.passageDiff.targetPage?.signals
          .filter((s) => !s.passed)
          .map((s) => s.id) ?? report.passageDiff.missingSignalsForTarget,
      forumHijackers: report.forums.slice(0, 5).map((f) => ({
        source: f.source,
        link: f.link,
      })),
    },
    patches: {
      markdown: report.passageDiff.markdownPatch,
      jsonLdType: report.passageDiff.jsonLdType,
      jsonLd: report.passageDiff.jsonLdPatch,
      jsonLdNote: report.passageDiff.jsonLdNote,
    },
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Builds all supported 1-click agent handoff formats cleanly from one audit report.
 */
export function buildAgentHandoffBundle(
  report: AuditReportPayload,
): AgentHandoffBundle {
  return {
    cursorMdc: buildCursorMdcRule(report),
    claudeCode: buildClaudeCodePrompt(report),
    antigravityMcpJson: buildAntigravityMcpPayload(report),
  };
}
