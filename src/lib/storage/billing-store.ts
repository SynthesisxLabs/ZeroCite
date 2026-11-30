import { getSupabaseAdminClient, type Json } from "@/lib/supabase";
import {
  getMemoryStore,
  type BillingOrderRecord,
  type BillingOrderStatus,
  type CachedQuotaResult,
  type CreditConsumptionResult,
  type SubscriptionPlan,
  type SubscriptionRecord,
} from "./memory-store";

const PLAN_MONTHLY_QUOTA: Record<SubscriptionPlan, number> = {
  free: 0,
  pro: 2_000,
  agency: 10_000,
};

/**
 * Persists a newly created Razorpay Payment Link in billing_orders.
 * Throws explicitly on Supabase error so checkout routes fail fast instead of dropping orders.
 */
export async function createBillingOrder(
  input: Omit<BillingOrderRecord, "createdAt" | "updatedAt">,
): Promise<BillingOrderRecord> {
  const nowIso = new Date().toISOString();
  const record: BillingOrderRecord = {
    ...input,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  getMemoryStore().billingOrders.set(record.paymentLinkId, record);

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { error } = await supabase.from("billing_orders").upsert(
      {
        user_id: record.userId,
        workspace_id: record.workspaceId ?? null,
        workspace_key: record.workspaceKey,
        payment_link_id: record.paymentLinkId,
        reference_id: record.referenceId,
        plan: record.plan,
        amount: record.amount,
        currency: record.currency,
        status: record.status,
        short_url: record.shortUrl,
        razorpay_payment_id: record.razorpayPaymentId,
        razorpay_event_id: record.razorpayEventId,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
      },
      { onConflict: "payment_link_id" },
    );

    if (error) {
      throw new Error(`Failed to persist billing order: ${error.message}`);
    }
  }

  return record;
}

/**
 * Applies a verified Razorpay webhook event idempotently.
 * Throws on Postgres failure so Razorpay retries the webhook cleanly instead of dropping entitlements.
 */
export async function applyBillingWebhookUpdate(params: {
  eventId: string;
  paymentLinkId: string;
  referenceId?: string;
  paymentId?: string | null;
  status: BillingOrderStatus;
  customerEmail?: string | null;
  planHint?: Exclude<SubscriptionPlan, "free">;
  rawPayload?: Json;
}): Promise<{ idempotentDuplicate: boolean; order: BillingOrderRecord | null }> {
  const store = getMemoryStore();
  if (store.processedEventIds.has(params.eventId)) {
    return {
      idempotentDuplicate: true,
      order: store.billingOrders.get(params.paymentLinkId) ?? null,
    };
  }

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data: existingEvent, error: lookupErr } = await supabase
      .from("billing_orders")
      .select("payment_link_id, status, razorpay_event_id")
      .eq("razorpay_event_id", params.eventId)
      .maybeSingle();

    if (lookupErr) {
      throw new Error(`Webhook idempotency lookup failed: ${lookupErr.message}`);
    }

    if (existingEvent) {
      return {
        idempotentDuplicate: true,
        order: store.billingOrders.get(existingEvent.payment_link_id) ?? null,
      };
    }
  }

  const nowIso = new Date().toISOString();
  let order = store.billingOrders.get(params.paymentLinkId) ?? null;

  if (!order && supabase) {
    const { data: dbOrder, error: orderFetchErr } = await supabase
      .from("billing_orders")
      .select("*")
      .eq("payment_link_id", params.paymentLinkId)
      .maybeSingle();

    if (orderFetchErr) {
      throw new Error(`Failed to load billing order: ${orderFetchErr.message}`);
    }

    if (dbOrder) {
      order = {
        id: dbOrder.id,
        userId: dbOrder.user_id,
        workspaceId: dbOrder.workspace_id,
        workspaceKey: dbOrder.workspace_key,
        paymentLinkId: dbOrder.payment_link_id,
        referenceId: dbOrder.reference_id,
        plan: dbOrder.plan === "agency" ? "agency" : "pro",
        amount: dbOrder.amount,
        currency: dbOrder.currency,
        status: dbOrder.status as BillingOrderStatus,
        shortUrl: dbOrder.short_url,
        razorpayPaymentId: dbOrder.razorpay_payment_id,
        razorpayEventId: dbOrder.razorpay_event_id,
        createdAt: dbOrder.created_at,
        updatedAt: dbOrder.updated_at,
      };
    }
  }

  const effectivePlan: Exclude<SubscriptionPlan, "free"> =
    order?.plan ?? params.planHint ?? "pro";

  if (supabase) {
    if (order) {
      const { error: updateErr } = await supabase
        .from("billing_orders")
        .update({
          status: params.status,
          razorpay_payment_id: params.paymentId ?? null,
          razorpay_event_id: params.eventId,
          raw_payload: params.rawPayload ?? null,
          updated_at: nowIso,
        })
        .eq("payment_link_id", params.paymentLinkId);

      if (updateErr) {
        throw new Error(`Failed to update billing order: ${updateErr.message}`);
      }
    } else {
      const { error: upsertErr } = await supabase.from("billing_orders").upsert(
        {
          payment_link_id: params.paymentLinkId,
          reference_id: params.referenceId ?? `rzp_${params.paymentLinkId}`,
          plan: effectivePlan,
          amount: PLAN_MONTHLY_QUOTA[effectivePlan] === 10_000 ? 799900 : 199900,
          currency: "INR",
          status: params.status,
          razorpay_payment_id: params.paymentId ?? null,
          razorpay_event_id: params.eventId,
          raw_payload: params.rawPayload ?? null,
          created_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: "payment_link_id" },
      );

      if (upsertErr) {
        throw new Error(`Failed to persist webhook billing order: ${upsertErr.message}`);
      }
    }
  }

  if (params.status === "paid") {
    const subscriberKey = order?.workspaceId
      ? `workspace:${order.workspaceId}`
      : order?.userId
        ? `user:${order.userId}`
        : order?.workspaceKey
          ? `workspace:${order.workspaceKey}`
          : params.referenceId
            ? `ref:${params.referenceId}`
            : `link:${params.paymentLinkId}`;

    const validUntil = new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000,
    ).toISOString();

    const subscription: SubscriptionRecord = {
      subscriberKey,
      userId: order?.userId ?? null,
      workspaceId: order?.workspaceId ?? null,
      customerEmail: params.customerEmail ?? null,
      plan: effectivePlan,
      monthlyCreditQuota: PLAN_MONTHLY_QUOTA[effectivePlan],
      creditsUsedThisPeriod: 0,
      paymentLinkId: params.paymentLinkId,
      status: "active",
      validUntil,
      updatedAt: nowIso,
    };

    if (supabase) {
      const { error: subErr } = await supabase.from("subscriptions").upsert(
        {
          subscriber_key: subscriberKey,
          user_id: subscription.userId,
          workspace_id: subscription.workspaceId ?? null,
          customer_email: subscription.customerEmail,
          plan: subscription.plan,
          monthly_credit_quota: subscription.monthlyCreditQuota,
          credits_used_this_period: 0,
          payment_link_id: subscription.paymentLinkId,
          status: subscription.status,
          valid_until: subscription.validUntil,
          updated_at: nowIso,
        },
        { onConflict: "subscriber_key" },
      );

      if (subErr) {
        throw new Error(`Failed to grant subscription entitlement: ${subErr.message}`);
      }
    }

    store.subscriptions.set(subscriberKey, subscription);
  }

  if (order) {
    order = {
      ...order,
      status: params.status,
      razorpayPaymentId: params.paymentId ?? order.razorpayPaymentId,
      razorpayEventId: params.eventId,
      updatedAt: nowIso,
    };
    store.billingOrders.set(order.paymentLinkId, order);
  }
  store.processedEventIds.add(params.eventId);

  return { idempotentDuplicate: false, order };
}

export async function getSubscriptionByKey(
  subscriberKey: string,
): Promise<SubscriptionRecord> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("subscriber_key", subscriberKey)
        .maybeSingle();

      if (!error && data) {
        return {
          subscriberKey: data.subscriber_key,
          userId: data.user_id,
          workspaceId: data.workspace_id,
          customerEmail: data.customer_email,
          plan:
            data.plan === "agency" || data.plan === "pro" ? data.plan : "free",
          monthlyCreditQuota: data.monthly_credit_quota,
          creditsUsedThisPeriod: data.credits_used_this_period,
          paymentLinkId: data.payment_link_id,
          status: (data.status as SubscriptionRecord["status"]) ?? "active",
          validUntil: data.valid_until,
          updatedAt: data.updated_at,
        };
      }
    } catch {
      // Fall back safely to memory store.
    }
  }

  return (
    getMemoryStore().subscriptions.get(subscriberKey) ?? {
      subscriberKey,
      userId: null,
      workspaceId: null,
      customerEmail: null,
      plan: "free",
      monthlyCreditQuota: 0,
      creditsUsedThisPeriod: 0,
      paymentLinkId: null,
      status: "active",
      validUntil: null,
      updatedAt: new Date(0).toISOString(),
    }
  );
}

/**
 * Atomically checks quota & consumes monthly credits via Supabase RPC (or memory fallback).
 */
export async function consumeSubscriberCredits(
  subscriberKey: string,
  credits: number,
): Promise<CreditConsumptionResult> {
  const safeCredits = Math.max(0, Math.floor(credits));
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    const { data, error } = await supabase.rpc("consume_subscriber_credits", {
      p_subscriber_key: subscriberKey,
      p_credits: safeCredits,
    });

    if (error) {
      throw new Error(`Credit quota check failed: ${error.message}`);
    }

    const row = Array.isArray(data) ? data[0] : undefined;
    if (!row) {
      return {
        allowed: false,
        plan: "free",
        monthlyCreditQuota: 0,
        creditsUsedThisPeriod: 0,
        remainingCredits: 0,
      };
    }

    return {
      allowed: Boolean(row.allowed),
      plan:
        row.plan === "agency" || row.plan === "pro" ? row.plan : "free",
      monthlyCreditQuota: Number(row.monthly_credit_quota ?? 0),
      creditsUsedThisPeriod: Number(row.credits_used_this_period ?? 0),
      remainingCredits: Number(row.remaining_credits ?? 0),
    };
  }

  const sub = getMemoryStore().subscriptions.get(subscriberKey);
  if (!sub || sub.status !== "active") {
    return {
      allowed: false,
      plan: sub?.plan ?? "free",
      monthlyCreditQuota: sub?.monthlyCreditQuota ?? 0,
      creditsUsedThisPeriod: sub?.creditsUsedThisPeriod ?? 0,
      remainingCredits: 0,
    };
  }

  if (sub.validUntil && Date.parse(sub.validUntil) < Date.now()) {
    return {
      allowed: false,
      plan: sub.plan,
      monthlyCreditQuota: sub.monthlyCreditQuota,
      creditsUsedThisPeriod: sub.creditsUsedThisPeriod,
      remainingCredits: 0,
    };
  }

  if (sub.creditsUsedThisPeriod + safeCredits > sub.monthlyCreditQuota) {
    return {
      allowed: false,
      plan: sub.plan,
      monthlyCreditQuota: sub.monthlyCreditQuota,
      creditsUsedThisPeriod: sub.creditsUsedThisPeriod,
      remainingCredits: Math.max(
        0,
        sub.monthlyCreditQuota - sub.creditsUsedThisPeriod,
      ),
    };
  }

  const updated: SubscriptionRecord = {
    ...sub,
    creditsUsedThisPeriod: sub.creditsUsedThisPeriod + safeCredits,
    updatedAt: new Date().toISOString(),
  };
  getMemoryStore().subscriptions.set(subscriberKey, updated);

  return {
    allowed: true,
    plan: updated.plan,
    monthlyCreditQuota: updated.monthlyCreditQuota,
    creditsUsedThisPeriod: updated.creditsUsedThisPeriod,
    remainingCredits: Math.max(
      0,
      updated.monthlyCreditQuota - updated.creditsUsedThisPeriod,
    ),
  };
}

/**
 * Enforces the PRD FR-13 free-tier cap (5 cached audits/month) while allowing unlimited
 * cached runs on active Pro & Agency subscriptions.
 */
export async function consumeCachedAuditQuota(
  subscriberKey: string,
  freeLimit = 5,
): Promise<CachedQuotaResult> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data, error } = await supabase.rpc("consume_cached_audit_quota", {
      p_subscriber_key: subscriberKey,
      p_free_limit: freeLimit,
    });

    if (error) {
      throw new Error(`Cached audit quota check failed: ${error.message}`);
    }

    const row = Array.isArray(data) ? data[0] : undefined;
    return {
      allowed: Boolean(row?.allowed ?? true),
      plan:
        row?.plan === "agency" || row?.plan === "pro" ? row.plan : "free",
      cachedUsed: Number(row?.cached_used ?? 0),
      remainingCached: Number(row?.remaining_cached ?? freeLimit),
    };
  }

  const store = getMemoryStore();
  const existing = store.subscriptions.get(subscriberKey) ?? {
    subscriberKey,
    userId: null,
    workspaceId: null,
    customerEmail: null,
    plan: "free" as const,
    monthlyCreditQuota: 0,
    creditsUsedThisPeriod: 0,
    cachedAuditsUsed: 0,
    paymentLinkId: null,
    status: "active" as const,
    validUntil: null,
    updatedAt: new Date().toISOString(),
  };

  if (
    (existing.plan === "pro" || existing.plan === "agency") &&
    existing.status === "active" &&
    (!existing.validUntil || Date.parse(existing.validUntil) >= Date.now())
  ) {
    return {
      allowed: true,
      plan: existing.plan,
      cachedUsed: existing.cachedAuditsUsed ?? 0,
      remainingCached: 999999,
    };
  }

  const used = existing.cachedAuditsUsed ?? 0;
  if (used >= freeLimit) {
    return {
      allowed: false,
      plan: existing.plan,
      cachedUsed: used,
      remainingCached: 0,
    };
  }

  const updated: SubscriptionRecord = {
    ...existing,
    cachedAuditsUsed: used + 1,
    updatedAt: new Date().toISOString(),
  };
  store.subscriptions.set(subscriberKey, updated);

  return {
    allowed: true,
    plan: updated.plan,
    cachedUsed: updated.cachedAuditsUsed ?? used + 1,
    remainingCached: Math.max(0, freeLimit - (updated.cachedAuditsUsed ?? used + 1)),
  };
}

export async function listBillingOrdersForActor(options: {
  workspaceId?: string | null;
  userId?: string | null;
  limit?: number;
}): Promise<BillingOrderRecord[]> {
  const safeLimit = Math.max(1, Math.min(50, options.limit ?? 20));
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    let query = supabase
      .from("billing_orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (options.workspaceId) {
      query = query.eq("workspace_id", options.workspaceId);
    } else if (options.userId) {
      query = query.eq("user_id", options.userId);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Failed to list billing orders: ${error.message}`);
    }

    if (data) {
      return data.map((row) => ({
        id: row.id,
        userId: row.user_id,
        workspaceId: row.workspace_id,
        workspaceKey: row.workspace_key,
        paymentLinkId: row.payment_link_id,
        referenceId: row.reference_id,
        plan: row.plan === "agency" ? "agency" : "pro",
        amount: row.amount,
        currency: row.currency,
        status: row.status as BillingOrderStatus,
        shortUrl: row.short_url,
        razorpayPaymentId: row.razorpay_payment_id,
        razorpayEventId: row.razorpay_event_id,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    }
  }

  return [...getMemoryStore().billingOrders.values()]
    .filter((o) => {
      if (options.workspaceId) return o.workspaceId === options.workspaceId;
      if (options.userId) return o.userId === options.userId;
      return true;
    })
    .reverse()
    .slice(0, safeLimit);
}
