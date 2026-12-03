import { getAuditRunById } from "@/lib/db";
import type { AuditReportPayload } from "@/lib/geo/types";
import type { AuthenticatedActor } from "./auth";

export type ResolvedReportOutcome =
  | { ok: true; report: AuditReportPayload }
  | { ok: false; status: number; error: string };

/**
 * Shared report resolver across /api/export and /api/prompts with strict ownership checks
 * whenever loading a persisted run by auditId.
 */
export async function resolveAuditReportForActor(params: {
  inlineReport?: Record<string, unknown>;
  auditId?: string;
  actor: AuthenticatedActor | null;
}): Promise<ResolvedReportOutcome> {
  if (params.inlineReport) {
    const candidate = params.inlineReport as unknown as AuditReportPayload;
    if (!Array.isArray(candidate.matrix) || !candidate.passageDiff) {
      return {
        ok: false,
        status: 400,
        error: "Inline report is missing required matrix or passageDiff fields.",
      };
    }
    return { ok: true, report: candidate };
  }

  if (!params.auditId) {
    return {
      ok: false,
      status: 400,
      error: "Either auditId or inline report payload is required.",
    };
  }

  const record = await getAuditRunById(params.auditId);
  if (!record) {
    return {
      ok: false,
      status: 404,
      error: "Audit run not found.",
    };
  }

  // Enforce strict ownership: require auth and reject unowned or cross-workspace records.
  if (!record.userId && !record.workspaceId) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: audit run has no owner.",
    };
  }

  if (!params.actor) {
    return {
      ok: false,
      status: 401,
      error: "Authentication required to access saved audit run.",
    };
  }
  const ownsUser =
    Boolean(record.userId) && record.userId === params.actor.userId;
  const ownsWorkspace =
    Boolean(record.workspaceId) &&
    record.workspaceId === params.actor.workspaceId;

  if (!ownsUser && !ownsWorkspace) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: audit run belongs to another workspace.",
    };
  }

  return { ok: true, report: record.report };
}
