import { NextResponse } from "next/server";
import { z } from "zod";
import { createRazorpayPaymentLink, ZEROCITE_PLANS } from "@/lib/billing";
import { getSubscriptionByKey, getWorkspaceMemberRole } from "@/lib/db";
import { authenticateRequest, enforceRouteRateLimit } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateLinkSchema = z.object({
  plan: z.enum(["pro", "agency"]),
  customerName: z.string().trim().min(1).max(120).optional(),
  customerEmail: z.string().trim().email().optional(),
  customerContact: z.string().trim().min(8).max(20).optional(),
  callbackUrl: z.string().url().optional(),
});

export async function GET(request: Request) {
  const rateError = await enforceRouteRateLimit(request, "billing", 30, 60_000);
  if (rateError) return rateError;

  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;

  const subscription = await getSubscriptionByKey(auth.actor!.subscriberKey);

  return NextResponse.json(
    {
      plans: ZEROCITE_PLANS,
      subscription,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const rateError = await enforceRouteRateLimit(request, "billing", 15, 60_000);
  if (rateError) return rateError;

  const auth = await authenticateRequest(request, {
    requireAuth: true,
    strictUserCheck: true,
  });
  if (!auth.ok) return auth.response;

  const actor = auth.actor!;
  if (actor.workspaceId && actor.userId) {
    const role = await getWorkspaceMemberRole(actor.workspaceId, actor.userId);
    if (role !== "owner" && role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: only workspace owners or admins can manage billing." },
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

  const parsed = CreateLinkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid Payment Link request parameters.",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  if (parsed.data.callbackUrl) {
    const requestOrigin = new URL(request.url).origin;
    const cbOrigin = new URL(parsed.data.callbackUrl).origin;
    if (cbOrigin !== requestOrigin) {
      return NextResponse.json(
        { error: "callbackUrl must match the application origin." },
        { status: 400 },
      );
    }
  }

  const result = await createRazorpayPaymentLink({
    ...parsed.data,
    userId: actor.userId,
    workspaceId: actor.workspaceId,
    workspaceKey: actor.workspaceId ?? actor.subscriberKey,
    customerEmail: parsed.data.customerEmail ?? actor.email ?? undefined,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json(
    {
      paymentLinkId: result.paymentLinkId,
      shortUrl: result.shortUrl,
      referenceId: result.referenceId,
      amount: result.amount,
      currency: result.currency,
      status: result.order.status,
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
