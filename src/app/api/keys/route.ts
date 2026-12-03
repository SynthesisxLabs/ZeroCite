import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getWorkspaceMemberRole,
  issueWorkspaceApiKey,
  listWorkspaceApiKeys,
  revokeWorkspaceApiKey,
} from "@/lib/db";
import { authenticateRequest, enforceRouteRateLimit } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateKeySchema = z.object({
  name: z.string().trim().min(2).max(80),
});

const DeleteKeySchema = z.object({
  id: z.string().uuid(),
});

async function resolveWorkspaceContext(request: Request) {
  const rateError = await enforceRouteRateLimit(request, "keys", 30, 60_000);
  if (rateError) return { ok: false as const, response: rateError };

  const auth = await authenticateRequest(request, {
    requireAuth: true,
    strictUserCheck: true,
  });
  if (!auth.ok) return { ok: false as const, response: auth.response };

  const workspaceId = auth.actor?.workspaceId;
  if (!workspaceId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Authenticated account has no active workspace." },
        { status: 400 },
      ),
    };
  }

  return {
    ok: true as const,
    workspaceId,
    userId: auth.actor?.userId ?? null,
  };
}

export async function GET(request: Request) {
  const ctx = await resolveWorkspaceContext(request);
  if (!ctx.ok) return ctx.response;

  const keys = await listWorkspaceApiKeys(ctx.workspaceId);
  return NextResponse.json(
    { keys },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const ctx = await resolveWorkspaceContext(request);
  if (!ctx.ok) return ctx.response;

  if (ctx.userId) {
    const role = await getWorkspaceMemberRole(ctx.workspaceId, ctx.userId);
    if (role !== "owner" && role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: only workspace owners or admins can issue API keys." },
        { status: 403 },
      );
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = CreateKeySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid API key name.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const issued = await issueWorkspaceApiKey({
    workspaceId: ctx.workspaceId,
    createdBy: ctx.userId,
    name: parsed.data.name,
  });

  return NextResponse.json(
    {
      apiKey: issued.plaintextKey,
      record: {
        id: issued.record.id,
        name: issued.record.name,
        keyPrefix: issued.record.keyPrefix,
        createdAt: issued.record.createdAt,
      },
      warning: "Store this API key now — it will never be shown again.",
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(request: Request) {
  const ctx = await resolveWorkspaceContext(request);
  if (!ctx.ok) return ctx.response;

  if (ctx.userId) {
    const role = await getWorkspaceMemberRole(ctx.workspaceId, ctx.userId);
    if (role !== "owner" && role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: only workspace owners or admins can revoke API keys." },
        { status: 403 },
      );
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = DeleteKeySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid UUID id is required.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const revoked = await revokeWorkspaceApiKey(parsed.data.id, ctx.workspaceId);
  if (!revoked) {
    return NextResponse.json(
      { error: "API key not found or already revoked." },
      { status: 404 },
    );
  }

  return NextResponse.json({ revoked: true, id: parsed.data.id }, { status: 200 });
}
