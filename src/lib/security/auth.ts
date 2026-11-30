import { NextResponse } from "next/server";
import {
  getSubscriptionByKey,
  getUserDefaultWorkspaceId,
  verifyApiKeyToken,
} from "@/lib/db";
import {
  buildUserSubscriberKey,
  buildWorkspaceSubscriberKey,
  extractBearerToken,
} from "@/lib/env";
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
  /** Prefer live auth.getUser() over getClaims() for sensitive mutations. */
  strictUserCheck?: boolean;
}

export type AuthResolution =
  | { ok: true; actor: AuthenticatedActor | null }
  | { ok: false; response: NextResponse };

/**
 * Checks non-destructively whether a subscriber has enough active quota before
 * executing an expensive upstream call (actual deduction occurs post-success).
 */
export async function checkPaidQuotaAvailability(
  actor: AuthenticatedActor,
  requiredCredits: number,
): Promise<NextResponse | null> {
  const sub = await getSubscriptionByKey(actor.subscriberKey);
  const expired = Boolean(sub.validUntil && Date.parse(sub.validUntil) < Date.now());
  const remaining =
    sub.status === "active" && !expired
      ? Math.max(0, sub.monthlyCreditQuota - sub.creditsUsedThisPeriod)
      : 0;

  if (remaining < requiredCredits) {
    return NextResponse.json(
      {
        error:
          "Insufficient monthly ZeroCite credits on your active plan. Upgrade to Pro or Agency.",
        plan: sub.plan,
        remainingCredits: remaining,
      },
      { status: 402 },
    );
  }

  return null;
}

/**
 * Unified server auth seam supporting Bearer `zc_live_*` API keys and `@supabase/ssr` cookies.
 */
export async function authenticateRequest(
  request: Request,
  options: AuthenticateOptions = {},
): Promise<AuthResolution> {
  const bearerToken = extractBearerToken(request);
  let actor: AuthenticatedActor | null = null;

  if (bearerToken) {
    const apiKey = await verifyApiKeyToken(bearerToken);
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
      subscriberKey: buildWorkspaceSubscriberKey(apiKey.workspaceId),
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
                ? buildWorkspaceSubscriberKey(workspaceId)
                : buildUserSubscriberKey(data.user.id),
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
              subscriberKey: workspaceId
                ? buildWorkspaceSubscriberKey(workspaceId)
                : buildUserSubscriberKey(sub),
            };
          }
        }
      }
    } catch {
      // cookies() is unavailable outside Next request context; handled below.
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

  return { ok: true, actor };
}
