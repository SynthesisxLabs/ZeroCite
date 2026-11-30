import { NextResponse } from "next/server";
import { processRazorpayWebhookEvent } from "@/lib/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Razorpay Webhook endpoint.
 * CRITICAL: Read exact raw text body BEFORE JSON parsing, and return 500 on DB failure
 * so Razorpay retries webhook delivery cleanly instead of silently losing entitlements.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signatureHeader = request.headers.get("x-razorpay-signature");
  const eventIdHeader = request.headers.get("x-razorpay-event-id");

  try {
    const outcome = await processRazorpayWebhookEvent({
      rawBody,
      signatureHeader,
      eventIdHeader,
    });

    if (!outcome.ok) {
      return NextResponse.json(
        { error: outcome.error },
        { status: outcome.status },
      );
    }

    return NextResponse.json(
      {
        received: true,
        handled: outcome.handled,
        idempotentDuplicate: outcome.idempotentDuplicate ?? false,
        event: outcome.event,
        orderStatus: outcome.orderStatus,
      },
      { status: 200 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Webhook persistence failure: ${err.message}`
            : "Webhook persistence failure.",
      },
      { status: 500 },
    );
  }
}
