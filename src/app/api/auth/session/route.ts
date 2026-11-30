import { NextResponse } from "next/server";
import {
  getSubscriptionByKey,
  listUserWorkspaces,
} from "@/lib/db";
import { authenticateRequest } from "@/lib/security";
import { createSupabaseSsrServerClient } from "@/lib/supabase/ssr";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateRequest(request, { requireAuth: false });
  if (!auth.ok) return auth.response;

  const actor = auth.actor;
  if (!actor) {
    return NextResponse.json(
      {
        authenticated: false,
        user: null,
        workspaces: [],
        subscription: null,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const [workspaces, subscription] = await Promise.all([
    actor.userId ? listUserWorkspaces(actor.userId) : Promise.resolve([]),
    getSubscriptionByKey(actor.subscriberKey),
  ]);

  return NextResponse.json(
    {
      authenticated: true,
      kind: actor.kind,
      user: actor.userId
        ? {
            id: actor.userId,
            email: actor.email,
            defaultWorkspaceId: actor.workspaceId,
          }
        : null,
      workspaces,
      subscription,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE() {
  try {
    const supabase = await createSupabaseSsrServerClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  } catch {
    // Non-fatal if cookies unavailable.
  }

  return NextResponse.json(
    { signedOut: true },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
