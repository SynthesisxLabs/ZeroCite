import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuditRunById } from "@/lib/db";
import type { AuditReportPayload } from "@/lib/geo/types";
import { buildAgentHandoffBundle } from "@/lib/prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PromptsRequestSchema = z.object({
  auditId: z.string().trim().min(1).optional(),
  report: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const auditId = searchParams.get("auditId")?.trim();

  if (!auditId) {
    return NextResponse.json(
      { error: "auditId query parameter is required." },
      { status: 400 },
    );
  }

  const record = await getAuditRunById(auditId);
  if (!record) {
    return NextResponse.json(
      { error: "Audit run not found." },
      { status: 404 },
    );
  }

  return NextResponse.json(buildAgentHandoffBundle(record.report), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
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

  const parsed = PromptsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid agent prompt request.", issues: parsed.error.issues },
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

  return NextResponse.json(buildAgentHandoffBundle(report), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
