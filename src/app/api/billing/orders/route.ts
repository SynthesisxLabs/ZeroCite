import { NextResponse } from "next/server";
import { listBillingOrdersForActor } from "@/lib/db";
import { authenticateRequest } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;

  const actor = auth.actor!;
  const orders = await listBillingOrdersForActor({
    workspaceId: actor.workspaceId,
    userId: actor.userId,
  });

  return NextResponse.json(
    { orders },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
