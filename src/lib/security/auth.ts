import { NextResponse } from "next/server";
import {
  consumeSubscriberCredits,
  getUserDefaultWorkspaceId,
  verifyApiKeyToken,
} from "@/lib/db";
import { createSupabaseSsrServerClient } from "@/lib/supabase/ssr";

export interface AuthenticatedActor {
  kind: "api_key" | "session";
  userId: string | null;
  workspaceId: string | null;
  email: string | null;
  subscriberKey: string;
}

export interface AuthenticateOptions {
  /** Reject anonymous requests with 401 when true. */
  requireAuth?: boolean;
  /** Prefer slower auth.getUser() over getClaims() for sensitive mutations. */
  strictUserCheck?: boolean;
  /** Deduct paid quota atomically when > 0 and caller is authenticated (or requireQuota is true). */
  consumeCredits?: number;
  /** Fail with 402 if actor lacks sufficient active subscription credits. */
  requirePaidQuota?: boolean;
}

export type AuthResolution =
  | { ok: true; actor: AuthenticatedActor | null }
  | { ok: false; response: NextResponse };

/**
 * Unified server auth & quota seam.
 * Supports Bearer API keys (`zc_live_*`) for CLI/MCP and `@supabase/ssr` cookies for web sessions.
 */
export async function authenticateRequest(
  request: Request,
  options: AuthenticateOptions = {},
): Promise<AuthResolution> {
  const authHeader = request.headers.get("authorization")?.trim();
  let actor: AuthenticatedActor | null = null;

  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    const apiKey = await verifyApiKeyToken(token);
    if (!apiKey) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Invalid or revoked ZeroCite API key." },
          { status: 401 },
        ),
      };
    }

    actor = {
      kind: "api_key",
      userId: apiKey.createdBy,
      workspaceId: apiKey.workspaceId,
      email: null,
      subscriberKey: `workspace:${apiKey.workspaceId}`,
    };
  } else {
    try {
      const ssr = await createSupabaseSsrServerClient();
      if (ssr) {
        if (options.strictUserCheck) {
          const { data, error } = await ssr.auth.getUser();
          if (!error && data.user) {
            const workspaceId = await getUserDefaultWorkspaceId(data.user.id);
            actor = {
              kind: "session",
              userId: data.user.id,
              workspaceId,
              email: data.user.email ?? null,
              subscriberKey: workspaceId
                ? `workspace:${workspaceId}`
                : `user:${data.user.id}`,
            };
          }
        } else {
          const { data, error } = await ssr.auth.getClaims();
          const claims = data?.claims;
          const sub = claims?.sub;
          if (!error && claims && typeof sub === "string" && sub.length > 0) {
            const workspaceId = await getUserDefaultWorkspaceId(sub);
            const claimEmail =
              typeof claims.email === "string" ? claims.email : null;
            actor = {
              kind: "session",
              userId: sub,
              workspaceId,
              email: claimEmail,
              subscriberKey: workspaceId ? `workspace:${workspaceId}` : `user:${sub}`,
            };
          }
        }
      }
    } catch {
      // cookies() is unavailable outside Next request context (e.g. unit tests); handled below.
    }
  }

  if (options.requireAuth && !actor) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Authentication required. Sign in with Supabase Auth or pass Authorization: Bearer zc_live_...",
        },
        { status: 401 },
      ),
    };
  }

  if (
    actor &&
    options.consumeCredits &&
    options.consumeCredits > 0 &&
    options.requirePaidQuota
  ) {
    const quota = await consumeSubscriberCredits(
      actor.subscriberKey,
      options.consumeCredits,
    );
    if (!quota.allowed) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error:
              "Insufficient monthly ZeroCite credits on your active plan. Upgrade to Pro or Agency.",
            plan: quota.plan,
            remainingCredits: quota.remainingCredits,
          },
          { status: 402 },
        ),
      };
    }
  }

  return { ok: true, actor };
}
