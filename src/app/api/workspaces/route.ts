import { NextResponse } from "next/server";
import { z } from "zod";
import { createWorkspaceForUser, listUserWorkspaces } from "@/lib/db";
import { authenticateRequest } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export async function GET(request: Request) {
  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;

  const userId = auth.actor?.userId;
  if (!userId) {
    return NextResponse.json(
      { workspaces: [] },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const workspaces = await listUserWorkspaces(userId);
  return NextResponse.json(
    { workspaces },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const auth = await authenticateRequest(request, {
    requireAuth: true,
    strictUserCheck: true,
  });
  if (!auth.ok) return auth.response;

  const userId = auth.actor?.userId;
  if (!userId) {
    return NextResponse.json(
      { error: "Workspace creation requires a signed-in user identity." },
      { status: 400 },
    );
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

  const parsed = CreateWorkspaceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid workspace name.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const workspace = await createWorkspaceForUser({
    ownerId: userId,
    name: parsed.data.name,
  });

  return NextResponse.json(
    { workspace },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
