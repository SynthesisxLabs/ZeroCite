import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuditRunById, listAuditRuns, saveAuditRun } from "@/lib/db";
import { executeAuditPipeline } from "@/lib/geo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AuditRequestSchema = z.object({
  query: z.string().trim().min(2).max(240),
  targetDomain: z.string().trim().max(120).optional(),
  competitorDomain: z.string().trim().max(120).optional(),
  country: z.enum(["in", "us", "uk", "gb"]).optional().default("in"),
  mode: z.enum(["cached", "live"]).optional().default("cached"),
  forceRefresh: z.boolean().optional().default(false),
  persist: z.boolean().optional().default(false),
  workspaceKey: z.string().trim().max(120).optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const auditId = searchParams.get("auditId")?.trim();
  const workspaceKey = searchParams.get("workspaceKey")?.trim();
  const limitParam = Number(searchParams.get("limit") ?? "20");

  if (auditId) {
    const record = await getAuditRunById(auditId);
    if (!record) {
      return NextResponse.json(
        { error: "Audit run not found." },
        { status: 404 },
      );
    }
    return NextResponse.json(record, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const runs = await listAuditRuns({
    workspaceKey,
    limit: Number.isFinite(limitParam) ? limitParam : 20,
  });

  return NextResponse.json(
    { runs },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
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

  const parsedInput = AuditRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        error: "Invalid audit parameters.",
        issues: parsedInput.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  const outcome = await executeAuditPipeline(parsedInput.data);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  if (parsedInput.data.mode === "live" || parsedInput.data.persist) {
    await saveAuditRun(outcome.report, {
      workspaceKey: parsedInput.data.workspaceKey ?? null,
    });
  }

  return NextResponse.json(outcome.report, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
