import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuditRunById } from "@/lib/db";
import { exportAuditReport, type AuditExportFormat } from "@/lib/export";
import type { AuditReportPayload } from "@/lib/geo/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ExportRequestSchema = z.object({
  format: z.enum(["json", "csv", "markdown", "pdf-spec"]),
  auditId: z.string().trim().min(1).optional(),
  report: z.record(z.string(), z.unknown()).optional(),
  download: z.boolean().optional().default(true),
});

function buildDownloadResponse(
  result: ReturnType<typeof exportAuditReport>,
  asDownload: boolean,
): Response {
  const headers: Record<string, string> = {
    "Content-Type": result.contentType,
    "Cache-Control": "no-store",
  };
  if (asDownload) {
    headers["Content-Disposition"] = `attachment; filename="${result.filename}"`;
  }
  return new Response(result.body, { status: 200, headers });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const auditId = searchParams.get("auditId")?.trim();
  const format = (searchParams.get("format")?.trim() ||
    "json") as AuditExportFormat;

  if (!["json", "csv", "markdown", "pdf-spec"].includes(format)) {
    return NextResponse.json(
      { error: "Unsupported export format. Use json, csv, markdown, or pdf-spec." },
      { status: 400 },
    );
  }

  if (!auditId) {
    return NextResponse.json(
      { error: "auditId query parameter is required for GET /api/export." },
      { status: 400 },
    );
  }

  const record = await getAuditRunById(auditId);
  if (!record) {
    return NextResponse.json(
      { error: "Audit run not found in Supabase or session store." },
      { status: 404 },
    );
  }

  return buildDownloadResponse(exportAuditReport(record.report, format), true);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = ExportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid export request parameters.",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  let report: AuditReportPayload | null = null;
  if (parsed.data.report) {
    report = parsed.data.report as unknown as AuditReportPayload;
  } else if (parsed.data.auditId) {
    const record = await getAuditRunById(parsed.data.auditId);
    report = record?.report ?? null;
  }

  if (!report || !Array.isArray(report.matrix) || !report.passageDiff) {
    return NextResponse.json(
      { error: "A valid auditId or full AuditReportPayload object is required." },
      { status: 404 },
    );
  }

  return buildDownloadResponse(
    exportAuditReport(report, parsed.data.format),
    parsed.data.download,
  );
}
