import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRazorpayCallbackSignature } from "@/lib/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CallbackQuerySchema = z.object({
  razorpay_payment_link_id: z.string().min(1),
  razorpay_payment_link_reference_id: z.string().min(1),
  razorpay_payment_link_status: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = CallbackQuerySchema.safeParse({
    razorpay_payment_link_id: searchParams.get("razorpay_payment_link_id") ?? "",
    razorpay_payment_link_reference_id:
      searchParams.get("razorpay_payment_link_reference_id") ?? "",
    razorpay_payment_link_status:
      searchParams.get("razorpay_payment_link_status") ?? "",
    razorpay_payment_id: searchParams.get("razorpay_payment_id") ?? "",
    razorpay_signature: searchParams.get("razorpay_signature") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { verified: false, error: "Missing required Razorpay callback parameters." },
      { status: 400 },
    );
  }

  const verified = verifyRazorpayCallbackSignature({
    paymentLinkId: parsed.data.razorpay_payment_link_id,
    paymentLinkReferenceId: parsed.data.razorpay_payment_link_reference_id,
    paymentLinkStatus: parsed.data.razorpay_payment_link_status,
    paymentId: parsed.data.razorpay_payment_id,
    signature: parsed.data.razorpay_signature,
  });

  if (!verified) {
    return NextResponse.json(
      { verified: false, error: "Invalid Razorpay callback signature." },
      { status: 401 },
    );
  }

  return NextResponse.json(
    {
      verified: true,
      paymentLinkId: parsed.data.razorpay_payment_link_id,
      paymentStatus: parsed.data.razorpay_payment_link_status,
      paymentId: parsed.data.razorpay_payment_id,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
