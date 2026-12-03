import { NextResponse } from "next/server";
import { z } from "zod";
import { exportAuditReport, type AuditExportFormat } from "@/lib/export";
import {
  authenticateRequest,
  enforceRouteRateLimit,
  resolveAuditReportForActor,
} from "@/lib/security";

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
  const rateError = await enforceRouteRateLimit(request, "export", 60, 60_000);
  if (rateError) return rateError;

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

  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;

  const resolved = await resolveAuditReportForActor({
    auditId,
    actor: auth.actor,
  });

  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error },
      { status: resolved.status },
    );
  }

  return buildDownloadResponse(exportAuditReport(resolved.report, format), true);
}

export async function POST(request: Request) {
  const rateError = await enforceRouteRateLimit(request, "export", 60, 60_000);
  if (rateError) return rateError;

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

  const auth = await authenticateRequest(request, {
    requireAuth: Boolean(parsed.data.auditId && !parsed.data.report),
  });
  if (!auth.ok) return auth.response;

  const resolved = await resolveAuditReportForActor({
    inlineReport: parsed.data.report,
    auditId: parsed.data.auditId,
    actor: auth.actor,
  });

  if (!resolved.ok) {
    return NextResponse.json(
      { error: resolved.error },
      { status: resolved.status },
    );
  }

  return buildDownloadResponse(
    exportAuditReport(resolved.report, parsed.data.format),
    parsed.data.download,
  );
}
