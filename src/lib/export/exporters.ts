import { buildExportedMarkdownReport } from "@/lib/geo/exporter";
import type { AuditReportPayload } from "@/lib/geo/types";

export type AuditExportFormat = "json" | "csv" | "markdown" | "pdf-spec";

export interface AuditPdfSpec {
  schemaVersion: "1.0";
  title: string;
  subtitle: string;
  generatedAtIso: string;
  summaryCards: Array<{ label: string; value: string }>;
  paradoxCallout: string | null;
  matrixTable: {
    headers: string[];
    rows: string[][];
  };
  passageDiffSummary: {
    targetUrl: string | null;
    targetScore: number | null;
    winnerUrl: string | null;
    winnerScore: number | null;
    simulatedAfterScore: number;
    missingSignals: string[];
  };
  markdownPatch: string;
  jsonLdType: string;
  jsonLdPatch: string;
  jsonLdNote: string;
}

export interface ExportResult {
  format: AuditExportFormat;
  filename: string;
  contentType: string;
  body: string;
}

function slugifyQuery(query: string): string {
  return (
    query
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "audit"
  );
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const raw = String(value);
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

/**
 * Serializes full structured audit output as formatted JSON.
 */
export function buildAuditJsonExport(report: AuditReportPayload): string {
  return JSON.stringify(
    {
      schemaVersion: "2.0",
      product: "ZeroCite",
      exportedAt: new Date().toISOString(),
      audit: report,
    },
    null,
    2,
  );
}

/**
 * Serializes the 4-surface divergence matrix into an RFC-4180 CSV spreadsheet.
 */
export function buildAuditCsvExport(report: AuditReportPayload): string {
  const headers = [
    "Query",
    "Country",
    "Domain",
    "Organic Rank",
    "AI Overview Cited",
    "AI Mode Cited",
    "ChatGPT Mentioned",
    "AI Surface Count",
    "Forum Hijacker",
    "Status Tag",
    "Organic URL",
  ];

  const rows = report.matrix.map((row) =>
    [
      report.query,
      report.country.toUpperCase(),
      row.domain,
      row.organicRank ?? "",
      row.aiOverviewCited ? "YES" : "NO",
      row.aiModeCited ? "YES" : "NO",
      row.chatGptMentioned ? "YES" : "NO",
      row.aiSurfaceCount,
      row.isForumHijacker ? "YES" : "NO",
      row.statusTag,
      row.organicUrl ?? "",
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  return [headers.map(escapeCsvCell).join(","), ...rows].join("\n");
}

/**
 * Builds a deterministic client-safe PDF layout specification (consumed by jsPDF or print view,
 * keeping 0 MB server PDF binaries out of Vercel serverless bundles).
 */
export function buildAuditPdfPrintSpec(report: AuditReportPayload): AuditPdfSpec {
  const missingSignals =
    report.passageDiff.targetPage?.signals
      .filter((s) => !s.passed)
      .map((s) => s.label) ?? [];

  return {
    schemaVersion: "1.0",
    title: `ZeroCite GEO Audit Report`,
    subtitle: `${report.query} (${report.country.toUpperCase()})`,
    generatedAtIso: new Date(report.generatedAt).toISOString(),
    summaryCards: [
      { label: "Cross-Engine Overlap", value: `${report.overlapPercent}%` },
      {
        label: "Paradox Domain",
        value: report.topParadoxDomain?.domain ?? "None detected",
      },
      {
        label: "AI Winner",
        value: report.topAiWinnerDomain?.domain ?? "N/A",
      },
      {
        label: "Target Score -> After",
        value: `${report.passageDiff.targetPage?.totalScore ?? 0}/6 -> ${report.passageDiff.simulatedAfterScore}/6`,
      },
    ],
    paradoxCallout: report.topParadoxDomain
      ? `${report.topParadoxDomain.domain} ranks #${report.topParadoxDomain.organicRank ?? "N/A"} organically yet captures ${report.topParadoxDomain.aiSurfaceCount}/3 AI citations.`
      : null,
    matrixTable: {
      headers: ["Domain", "Organic", "AI Overview", "AI Mode", "ChatGPT", "Status"],
      rows: report.matrix.slice(0, 15).map((r) => [
        r.domain,
        r.organicRank ? `#${r.organicRank}` : "—",
        r.aiOverviewCited ? "Cited" : "No",
        r.aiModeCited ? "Cited" : "No",
        r.chatGptMentioned ? "Yes" : "No",
        r.statusTag,
      ]),
    },
    passageDiffSummary: {
      targetUrl: report.passageDiff.targetPage?.url ?? null,
      targetScore: report.passageDiff.targetPage?.totalScore ?? null,
      winnerUrl: report.passageDiff.winnerPage?.url ?? null,
      winnerScore: report.passageDiff.winnerPage?.totalScore ?? null,
      simulatedAfterScore: report.passageDiff.simulatedAfterScore,
      missingSignals,
    },
    markdownPatch: report.passageDiff.markdownPatch,
    jsonLdType: report.passageDiff.jsonLdType,
    jsonLdPatch: report.passageDiff.jsonLdPatch,
    jsonLdNote: report.passageDiff.jsonLdNote,
  };
}

/**
 * Unified export dispatcher across JSON, CSV, Markdown, and client PDF layout specs.
 */
export function exportAuditReport(
  report: AuditReportPayload,
  format: AuditExportFormat,
): ExportResult {
  const slug = slugifyQuery(report.query);
  const dateStamp = new Date(report.generatedAt).toISOString().slice(0, 10);

  switch (format) {
    case "json":
      return {
        format,
        filename: `zerocite-audit-${slug}-${dateStamp}.json`,
        contentType: "application/json; charset=utf-8",
        body: buildAuditJsonExport(report),
      };
    case "csv":
      return {
        format,
        filename: `zerocite-matrix-${slug}-${dateStamp}.csv`,
        contentType: "text/csv; charset=utf-8",
        body: buildAuditCsvExport(report),
      };
    case "markdown":
      return {
        format,
        filename: `zerocite-dossier-${slug}-${dateStamp}.md`,
        contentType: "text/markdown; charset=utf-8",
        body:
          report.exportedMarkdown || buildExportedMarkdownReport(report),
      };
    case "pdf-spec":
      return {
        format,
        filename: `zerocite-pdf-spec-${slug}-${dateStamp}.json`,
        contentType: "application/json; charset=utf-8",
        body: JSON.stringify(buildAuditPdfPrintSpec(report), null, 2),
      };
  }
}
