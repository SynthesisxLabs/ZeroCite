import crypto from "node:crypto";
import { z } from "zod";
import {
  applyBillingWebhookUpdate,
  createBillingOrder,
  type BillingOrderRecord,
  type BillingOrderStatus,
} from "@/lib/db";
import type { Json } from "@/lib/supabase";
import { getPaidPlanDefinition, type PaidPlanId } from "./plans";

const RAZORPAY_PAYMENT_LINKS_URL = "https://api.razorpay.com/v1/payment_links";

function isUnconfiguredSecret(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return (
    trimmed.length === 0 ||
    trimmed.includes("your_") ||
    trimmed.endsWith("_here")
  );
}

export interface CreatePaymentLinkInput {
  plan: PaidPlanId;
  userId?: string | null;
  workspaceId?: string | null;
  workspaceKey?: string | null;
  customerName?: string;
  customerEmail?: string;
  customerContact?: string;
  callbackUrl?: string;
}

export interface CreatePaymentLinkResult {
  ok: true;
  paymentLinkId: string;
  shortUrl: string;
  referenceId: string;
  amount: number;
  currency: "INR";
  order: BillingOrderRecord;
}

export interface CreatePaymentLinkError {
  ok: false;
  status: number;
  error: string;
}

const RazorpayApiResponseSchema = z.object({
  id: z.string().min(1),
  short_url: z.string().url(),
  reference_id: z.string().optional(),
  amount: z.number().int().positive().optional(),
  currency: z.string().optional(),
  status: z.string().optional(),
});

/**
 * Creates a hosted Razorpay Payment Link and stores the pending order in Supabase.
 * Notice: when callbackUrl is supplied, Razorpay mandates callback_method: "get".
 */
export async function createRazorpayPaymentLink(
  input: CreatePaymentLinkInput,
): Promise<CreatePaymentLinkResult | CreatePaymentLinkError> {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (isUnconfiguredSecret(keyId) || isUnconfiguredSecret(keySecret)) {
    return {
      ok: false,
      status: 503,
      error:
        "Razorpay API credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the server.",
    };
  }

  const planDef = getPaidPlanDefinition(input.plan);
  const actorPrefix = input.userId
    ? `usr_${input.userId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12)}`
    : input.workspaceKey
      ? `ws_${input.workspaceKey.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12)}`
      : "anon";
  const referenceId = `zc_${actorPrefix}_${Date.now().toString(36)}`.slice(
    0,
    40,
  );

  const payload: Record<string, unknown> = {
    amount: planDef.amountPaise,
    currency: planDef.currency,
    description: planDef.description,
    reference_id: referenceId,
    notes: {
      plan: planDef.id,
      userId: input.userId ?? "",
      workspaceKey: input.workspaceKey ?? "",
    },
  };

  if (input.customerName || input.customerEmail || input.customerContact) {
    payload.customer = {
      ...(input.customerName ? { name: input.customerName } : {}),
      ...(input.customerEmail ? { email: input.customerEmail } : {}),
      ...(input.customerContact ? { contact: input.customerContact } : {}),
    };
  }

  if (input.callbackUrl) {
    payload.callback_url = input.callbackUrl;
    payload.callback_method = "get";
  }

  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;

  let res: Response;
  try {
    res = await fetch(RAZORPAY_PAYMENT_LINKS_URL, {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error:
        err instanceof Error
          ? `Failed to reach Razorpay API: ${err.message}`
          : "Failed to reach Razorpay API.",
    };
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return {
      ok: false,
      status: res.status >= 400 && res.status < 500 ? res.status : 502,
      error: `Razorpay Payment Link creation failed (HTTP ${res.status}): ${errText.slice(0, 200)}`,
    };
  }

  const rawJson = (await res.json()) as unknown;
  const parsed = RazorpayApiResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    return {
      ok: false,
      status: 502,
      error: "Unexpected response schema returned by Razorpay Payment Links API.",
    };
  }

  const order = await createBillingOrder({
    userId: input.userId ?? null,
    workspaceId: input.workspaceId ?? null,
    workspaceKey: input.workspaceKey ?? null,
    paymentLinkId: parsed.data.id,
    referenceId: parsed.data.reference_id ?? referenceId,
    plan: input.plan,
    amount: parsed.data.amount ?? planDef.amountPaise,
    currency: parsed.data.currency ?? planDef.currency,
    status: "created",
    shortUrl: parsed.data.short_url,
    razorpayPaymentId: null,
    razorpayEventId: null,
  });

  return {
    ok: true,
    paymentLinkId: parsed.data.id,
    shortUrl: parsed.data.short_url,
    referenceId: order.referenceId,
    amount: order.amount,
    currency: "INR",
    order,
  };
}

function timingSafeHexEqual(receivedHex: string, expectedHex: string): boolean {
  const a = Buffer.from(receivedHex.trim(), "utf8");
  const b = Buffer.from(expectedHex.trim(), "utf8");
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies X-Razorpay-Signature against the exact unparsed raw request body.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET,
): boolean {
  if (!signatureHeader || isUnconfiguredSecret(webhookSecret)) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret!.trim())
    .update(rawBody)
    .digest("hex");

  return timingSafeHexEqual(signatureHeader, expectedSignature);
}

/**
 * Verifies redirect callback_url query parameter signature from Razorpay checkout.
 */
export function verifyRazorpayCallbackSignature(
  params: {
    paymentLinkId: string;
    paymentLinkReferenceId: string;
    paymentLinkStatus: string;
    paymentId: string;
    signature: string;
  },
  keySecret = process.env.RAZORPAY_KEY_SECRET,
): boolean {
  if (isUnconfiguredSecret(keySecret)) {
    return false;
  }

  const signedPayload = [
    params.paymentLinkId,
    params.paymentLinkReferenceId,
    params.paymentLinkStatus,
    params.paymentId,
  ].join("|");

  const expectedSignature = crypto
    .createHmac("sha256", keySecret!.trim())
    .update(signedPayload)
    .digest("hex");

  return timingSafeHexEqual(params.signature, expectedSignature);
}

const WebhookPayloadSchema = z.object({
  event: z.string(),
  payload: z.object({
    payment_link: z
      .object({
        entity: z.object({
          id: z.string().min(1),
          reference_id: z.string().optional(),
          status: z.string().optional(),
          notes: z
            .record(z.string(), z.unknown())
            .optional()
            .nullable(),
          customer: z
            .object({
              email: z.string().optional().nullable(),
            })
            .optional()
            .nullable(),
        }),
      })
      .optional(),
    payment: z
      .object({
        entity: z.object({
          id: z.string().optional(),
          email: z.string().optional().nullable(),
        }),
      })
      .optional(),
  }),
});

function mapWebhookEventToStatus(event: string): BillingOrderStatus | null {
  switch (event) {
    case "payment_link.paid":
      return "paid";
    case "payment_link.cancelled":
      return "cancelled";
    case "payment_link.expired":
      return "expired";
    default:
      return null;
  }
}

export interface ProcessWebhookResult {
  ok: boolean;
  status: number;
  handled: boolean;
  idempotentDuplicate?: boolean;
  event?: string;
  orderStatus?: BillingOrderStatus;
  error?: string;
}

/**
 * Verifies raw webhook body HMAC SHA-256 first, parses JSON only after verification,
 * and updates Supabase billing_orders + subscriptions idempotently.
 */
export async function processRazorpayWebhookEvent(params: {
  rawBody: string;
  signatureHeader: string | null;
  eventIdHeader?: string | null;
}): Promise<ProcessWebhookResult> {
  if (isUnconfiguredSecret(process.env.RAZORPAY_WEBHOOK_SECRET)) {
    return {
      ok: false,
      status: 503,
      handled: false,
      error: "RAZORPAY_WEBHOOK_SECRET is not configured on the server.",
    };
  }

  if (!verifyRazorpayWebhookSignature(params.rawBody, params.signatureHeader)) {
    return {
      ok: false,
      status: 401,
      handled: false,
      error: "Invalid Razorpay webhook signature.",
    };
  }

  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(params.rawBody);
  } catch {
    return {
      ok: false,
      status: 400,
      handled: false,
      error: "Invalid JSON webhook payload.",
    };
  }

  const parsed = WebhookPayloadSchema.safeParse(jsonBody);
  if (!parsed.success || !parsed.data.payload.payment_link?.entity) {
    return {
      ok: true,
      status: 200,
      handled: false,
      event:
        typeof (jsonBody as Record<string, unknown>)?.event === "string"
          ? ((jsonBody as Record<string, unknown>).event as string)
          : "unknown",
    };
  }

  const nextStatus = mapWebhookEventToStatus(parsed.data.event);
  if (!nextStatus) {
    return {
      ok: true,
      status: 200,
      handled: false,
      event: parsed.data.event,
    };
  }

  const plEntity = parsed.data.payload.payment_link.entity;
  const paymentEntity = parsed.data.payload.payment?.entity;
  const notePlan = plEntity.notes?.plan;
  const planHint: PaidPlanId = notePlan === "agency" ? "agency" : "pro";
  const eventId =
    params.eventIdHeader?.trim() ||
    `${plEntity.id}:${parsed.data.event}:${paymentEntity?.id ?? nextStatus}`;

  const outcome = await applyBillingWebhookUpdate({
    eventId,
    paymentLinkId: plEntity.id,
    referenceId: plEntity.reference_id,
    paymentId: paymentEntity?.id ?? null,
    status: nextStatus,
    customerEmail: paymentEntity?.email ?? plEntity.customer?.email ?? null,
    planHint,
    rawPayload: jsonBody as Json,
  });

  return {
    ok: true,
    status: 200,
    handled: true,
    idempotentDuplicate: outcome.idempotentDuplicate,
    event: parsed.data.event,
    orderStatus: nextStatus,
  };
}
