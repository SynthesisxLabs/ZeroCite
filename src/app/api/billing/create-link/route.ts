import { NextResponse } from "next/server";
import { z } from "zod";
import { createRazorpayPaymentLink, ZEROCITE_PLANS } from "@/lib/billing";
import { getSubscriptionByKey } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateLinkSchema = z.object({
  plan: z.enum(["pro", "agency"]),
  userId: z.string().uuid().optional().nullable(),
  workspaceKey: z.string().trim().min(1).max(120).optional().nullable(),
  customerName: z.string().trim().min(1).max(120).optional(),
  customerEmail: z.string().trim().email().optional(),
  customerContact: z.string().trim().min(8).max(20).optional(),
  callbackUrl: z.string().url().optional(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const subscriberKey =
    searchParams.get("subscriberKey")?.trim() || "workspace:default";
  const subscription = await getSubscriptionByKey(subscriberKey);

  return NextResponse.json(
    {
      plans: ZEROCITE_PLANS,
      subscription,
    },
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

  const result = await createRazorpayPaymentLink(parsed.data);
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
