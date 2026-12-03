import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAuthCallback } from "@/app/api/auth/callback/route";
import { sanitizeAuthRedirectPath } from "@/lib/security";
import {
  DELETE as deleteSession,
  GET as getSession,
} from "@/app/api/auth/session/route";
import { GET as getAudit, POST as postAudit } from "@/app/api/audit/route";
import {
  GET as getBillingStatus,
  POST as postCreatePaymentLink,
} from "@/app/api/billing/create-link/route";
import { GET as getBillingOrders } from "@/app/api/billing/orders/route";
import { GET as getBillingVerify } from "@/app/api/billing/verify/route";
import { GET as getWorkspaces, POST as postWorkspace } from "@/app/api/workspaces/route";
import { GET as getCronMonitors } from "@/app/api/cron/monitors/route";
import { POST as postExport } from "@/app/api/export/route";
import { GET as getHealth } from "@/app/api/health/route";
import {
  DELETE as deleteKey,
  GET as getKeys,
  POST as postKey,
} from "@/app/api/keys/route";
import { GET as getMediaImages } from "@/app/api/media/images/route";
import { GET as getMediaVideos } from "@/app/api/media/videos/route";
import { GET as getMonitors, POST as postMonitor } from "@/app/api/monitors/route";
import { POST as postPrompts } from "@/app/api/prompts/route";
import { GET as getStudioScrape } from "@/app/api/studio/scrape/route";
import { POST as postRazorpayWebhook } from "@/app/api/webhooks/razorpay/route";
import {
  consumeSubscriberCredits,
  getCachedEntry,
  getSubscriptionByKey,
  issueWorkspaceApiKey,
  resetStoreForTests,
  revokeWorkspaceApiKey,
  setCachedEntry,
} from "@/lib/db";
import {
  getSupabaseAdminClient,
  isSupabaseServerConfigured,
  resetSupabaseAdminClientForTests,
} from "@/lib/supabase";

describe("Production Supabase backend: Auth, RBAC/IDOR, SSRF, Quotas, Cron, Exports & Razorpay", () => {
  let acmeApiKey = "";
  let otherApiKey = "";
  const wsAcmeId = "11111111-1111-4111-8111-111111111111";
  const wsOtherId = "22222222-2222-4222-8222-222222222222";

  beforeEach(async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    delete process.env.CRON_SECRET;
    delete process.env.ZEROCITE_ENFORCE_AUTH_FOR_LIVE;
    process.env.SCRAPINGDOG_API_KEY = "mock-prod-scrapingdog-key";
    resetStoreForTests();
    resetSupabaseAdminClientForTests();

    acmeApiKey = (
      await issueWorkspaceApiKey({
        workspaceId: wsAcmeId,
        name: "Acme CI Key",
      })
    ).plaintextKey;

    otherApiKey = (
      await issueWorkspaceApiKey({
        workspaceId: wsOtherId,
        name: "Other Tenant Key",
      })
    ).plaintextKey;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetStoreForTests();
    resetSupabaseAdminClientForTests();
    delete process.env.SCRAPINGDOG_API_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    delete process.env.CRON_SECRET;
    delete process.env.ZEROCITE_ENFORCE_AUTH_FOR_LIVE;
  });

  it("reports clean health status and rejects unauthenticated protected endpoints with 401", async () => {
    expect(isSupabaseServerConfigured()).toBe(false);
    expect(getSupabaseAdminClient()).toBeNull();

    const healthRes = await getHealth();
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as {
      status: string;
      services: { scrapingdog: { configured: boolean } };
    };
    expect(healthJson.status).toBe("ok");
    expect(healthJson.services.scrapingdog.configured).toBe(true);

    expect(
      (await getAudit(new Request("http://localhost:3000/api/audit"))).status,
    ).toBe(401);
    expect(
      (await getMonitors(new Request("http://localhost:3000/api/monitors"))).status,
    ).toBe(401);
    expect(
      (
        await getMediaImages(
          new Request("http://localhost:3000/api/media/images?query=crm"),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await getStudioScrape(
          new Request("http://localhost:3000/api/studio/scrape?url=https://example.com"),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await postCreatePaymentLink(
          new Request("http://localhost:3000/api/billing/create-link", {
            method: "POST",
            body: JSON.stringify({ plan: "pro" }),
          }),
        )
      ).status,
    ).toBe(401);
  });

  it("enforces tenant isolation (prevents cross-workspace IDOR) and API key revocation", async () => {
    const auditRes = await postAudit(
      new Request("http://localhost:3000/api/audit", {
        method: "POST",
        headers: { Authorization: `Bearer ${acmeApiKey}` },
        body: JSON.stringify({
          query: "best payment gateway for Indian startups",
          country: "in",
          mode: "cached",
        }),
      }),
    );
    expect(auditRes.status).toBe(200);
    const report = (await auditRes.json()) as { auditId: string };

    // Same workspace can export & build prompts
    for (const format of ["json", "csv", "markdown", "pdf-spec"] as const) {
      const expRes = await postExport(
        new Request("http://localhost:3000/api/export", {
          method: "POST",
          headers: { Authorization: `Bearer ${acmeApiKey}` },
          body: JSON.stringify({ auditId: report.auditId, format }),
        }),
      );
      expect(expRes.status).toBe(200);
      expect(expRes.headers.get("content-disposition")).toContain("attachment");
    }

    const promptRes = await postPrompts(
      new Request("http://localhost:3000/api/prompts", {
        method: "POST",
        headers: { Authorization: `Bearer ${acmeApiKey}` },
        body: JSON.stringify({ auditId: report.auditId }),
      }),
    );
    expect(promptRes.status).toBe(200);
    const prompts = (await promptRes.json()) as {
      cursorMdc: string;
      antigravityMcpJson: string;
    };
    expect(prompts.cursorMdc).toContain("globs: **/*.md");
    expect(JSON.parse(prompts.antigravityMcpJson).tool).toBe("zerocite_audit");

    // Different tenant cannot export or read ws-acme's saved auditId
    const forbiddenGet = await getAudit(
      new Request(`http://localhost:3000/api/audit?auditId=${report.auditId}`, {
        headers: { Authorization: `Bearer ${otherApiKey}` },
      }),
    );
    expect(forbiddenGet.status).toBe(403);

    const forbiddenExport = await postExport(
      new Request("http://localhost:3000/api/export", {
        method: "POST",
        headers: { Authorization: `Bearer ${otherApiKey}` },
        body: JSON.stringify({ auditId: report.auditId, format: "json" }),
      }),
    );
    expect(forbiddenExport.status).toBe(403);

    // Creating, listing & revoking API keys via /api/keys HTTP handlers
    const createdKeyRes = await postKey(
      new Request("http://localhost:3000/api/keys", {
        method: "POST",
        headers: { Authorization: `Bearer ${acmeApiKey}` },
        body: JSON.stringify({ name: "CLI Integration Key" }),
      }),
    );
    expect(createdKeyRes.status).toBe(201);
    const createdKeyJson = (await createdKeyRes.json()) as {
      apiKey: string;
      record: { id: string; keyPrefix: string };
    };
    expect(createdKeyJson.apiKey.startsWith("zc_live_")).toBe(true);

    const listKeysRes = await getKeys(
      new Request("http://localhost:3000/api/keys", {
        headers: { Authorization: `Bearer ${acmeApiKey}` },
      }),
    );
    expect(listKeysRes.status).toBe(200);
    const listedKeys = (await listKeysRes.json()) as {
      keys: Array<{ id: string; keyHash?: string }>;
    };
    expect(listedKeys.keys.some((k) => k.id === createdKeyJson.record.id)).toBe(true);
    expect(listedKeys.keys.every((k) => k.keyHash === undefined)).toBe(true);

    const delKeyRes = await deleteKey(
      new Request("http://localhost:3000/api/keys", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${acmeApiKey}` },
        body: JSON.stringify({ id: createdKeyJson.record.id }),
      }),
    );
    expect(delKeyRes.status).toBe(200);

    const revokedAttempt = await getMonitors(
      new Request("http://localhost:3000/api/monitors", {
        headers: { Authorization: `Bearer ${createdKeyJson.apiKey}` },
      }),
    );
    expect(revokedAttempt.status).toBe(401);

    // Explicitly verify helper revoke path stays tested too
    const extraKey = await issueWorkspaceApiKey({
      workspaceId: wsAcmeId,
      name: "Direct Helper Key",
    });
    expect(await revokeWorkspaceApiKey(extraKey.record.id, wsAcmeId)).toBe(true);
  });

  it("blocks SSRF internal/metadata URLs in /api/studio/scrape and caches Scrapingdog Studio calls", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    for (const badUrl of [
      "http://127.0.0.1:8080/admin",
      "http://localhost:3000/api/health",
      "http://169.254.169.254/latest/meta-data",
      "http://10.0.0.4/internal",
      "ftp://example.com/file",
    ]) {
      const res = await getStudioScrape(
        new Request(
          `http://localhost:3000/api/studio/scrape?url=${encodeURIComponent(badUrl)}`,
          { headers: { Authorization: `Bearer ${acmeApiKey}` } },
        ),
      );
      expect(res.status).toBe(400);
    }
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/google_images")) {
        return new Response(
          JSON.stringify({
            images_results: [
              { title: "Whey", image: "https://cdn.example.com/w.jpg", rank: 1 },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/google_videos")) {
        return new Response(
          JSON.stringify({
            video_results: [
              { title: "Review", link: "https://youtube.com/watch?v=1", duration: "04:00" },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          html: "<h1>Guide</h1>",
          markdown: "# Guide",
          links: ["https://example.com/docs"],
          images: [],
          summary: "Summary",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const imgRes = await getMediaImages(
      new Request("http://localhost:3000/api/media/images?query=whey+protein", {
        headers: { Authorization: `Bearer ${acmeApiKey}` },
      }),
    );
    expect(imgRes.status).toBe(200);
    expect(((await imgRes.json()) as { estimatedCredits: number }).estimatedCredits).toBe(10);

    const vidRes = await getMediaVideos(
      new Request("http://localhost:3000/api/media/videos?query=payment+gateway", {
        headers: { Authorization: `Bearer ${acmeApiKey}` },
      }),
    );
    expect(vidRes.status).toBe(200);
    expect(((await vidRes.json()) as { estimatedCredits: number }).estimatedCredits).toBe(5);

    const studioRes = await getStudioScrape(
      new Request(
        "http://localhost:3000/api/studio/scrape?url=https://example.com/guide",
        { headers: { Authorization: `Bearer ${acmeApiKey}` } },
      ),
    );
    expect(studioRes.status).toBe(200);
    expect(((await studioRes.json()) as { html: string }).html).toBe("<h1>Guide</h1>");
  });

  it("enforces cache expiration TTL and atomic monthly credit quotas after Razorpay webhook upgrade", async () => {
    await setCachedEntry({
      cache_key: "expired-key",
      endpoint: "/google/ai_overview",
      params_json: "{}",
      response_body: "{}",
      content_type: "application/json",
      status_code: 200,
      credits_estimated: 5,
      created_at: Date.now() - 120_000,
      expires_at: Date.now() - 10_000,
    });
    expect(await getCachedEntry("expired-key")).toBeNull();

    process.env.RAZORPAY_KEY_ID = "rzp_test_key123";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret456";
    process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_789";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "plink_test_002",
          short_url: "https://rzp.io/i/plink_test_002",
          reference_id: "zc_ws_acme",
          amount: 199900,
          currency: "INR",
          status: "created",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const createRes = await postCreatePaymentLink(
      new Request("http://localhost:3000/api/billing/create-link", {
        method: "POST",
        headers: { Authorization: `Bearer ${acmeApiKey}` },
        body: JSON.stringify({
          plan: "pro",
          customerEmail: "founder@acme.in",
          callbackUrl: "http://localhost:3000/billing/success",
        }),
      }),
    );
    expect(createRes.status).toBe(201);

    const webhookBody = JSON.stringify({
      event: "payment_link.paid",
      payload: {
        payment_link: {
          entity: {
            id: "plink_test_002",
            reference_id: "zc_ws_acme",
            status: "paid",
            notes: { plan: "pro" },
            customer: { email: "founder@acme.in" },
          },
        },
        payment: {
          entity: { id: "pay_test_002", email: "founder@acme.in" },
        },
      },
    });

    const sig = crypto
      .createHmac("sha256", "whsec_test_789")
      .update(webhookBody)
      .digest("hex");

    expect(
      (
        await postRazorpayWebhook(
          new Request("http://localhost:3000/api/webhooks/razorpay", {
            method: "POST",
            headers: { "x-razorpay-signature": "forged" },
            body: webhookBody,
          }),
        )
      ).status,
    ).toBe(401);

    const paidRes = await postRazorpayWebhook(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: {
          "x-razorpay-signature": sig,
          "x-razorpay-event-id": "evt_paid_002",
        },
        body: webhookBody,
      }),
    );
    expect(paidRes.status).toBe(200);

    // Duplicate replay stays idempotent
    const replayRes = await postRazorpayWebhook(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: {
          "x-razorpay-signature": sig,
          "x-razorpay-event-id": "evt_paid_002",
        },
        body: webhookBody,
      }),
    );
    expect(((await replayRes.json()) as { idempotentDuplicate: boolean }).idempotentDuplicate).toBe(true);

    // Pro subscription active on wsAcmeId -> consume credits up to quota
    const sub = await getSubscriptionByKey(`workspace:${wsAcmeId}`);
    expect(sub.plan).toBe("pro");
    expect(sub.monthlyCreditQuota).toBe(2000);

    const consumed = await consumeSubscriberCredits(`workspace:${wsAcmeId}`, 2000);
    expect(consumed.allowed).toBe(true);
    expect(consumed.remainingCredits).toBe(0);

    // Enforced live audit returns 402 pre-flight when 0 quota remains (without calling upstream)
    process.env.ZEROCITE_ENFORCE_AUTH_FOR_LIVE = "true";
    const overQuotaRes = await postAudit(
      new Request("http://localhost:3000/api/audit", {
        method: "POST",
        headers: { Authorization: `Bearer ${acmeApiKey}` },
        body: JSON.stringify({
          query: "best crm software",
          mode: "live",
        }),
      }),
    );
    expect(overQuotaRes.status).toBe(402);

    // Callback verify endpoint validates signed redirect
    const cbSig = crypto
      .createHmac("sha256", "rzp_test_secret456")
      .update("plink_test_002|zc_ws_acme|paid|pay_test_002")
      .digest("hex");
    const verifyRes = await getBillingVerify(
      new Request(
        `http://localhost:3000/api/billing/verify?razorpay_payment_link_id=plink_test_002&razorpay_payment_link_reference_id=zc_ws_acme&razorpay_payment_link_status=paid&razorpay_payment_id=pay_test_002&razorpay_signature=${cbSig}`,
      ),
    );
    expect(verifyRes.status).toBe(200);

    const statusRes = await getBillingStatus(
      new Request("http://localhost:3000/api/billing/create-link", {
        headers: { Authorization: `Bearer ${acmeApiKey}` },
      }),
    );
    expect(statusRes.status).toBe(200);
  });

  it("authenticates /api/cron/monitors via CRON_SECRET and executes due monitors", async () => {
    process.env.CRON_SECRET = "cron_super_secret_123";

    await postMonitor(
      new Request("http://localhost:3000/api/monitors", {
        method: "POST",
        headers: { Authorization: `Bearer ${acmeApiKey}` },
        body: JSON.stringify({
          query: "best payment gateway for Indian startups",
          targetDomain: "razorpay.com",
          cadence: "daily",
        }),
      }),
    );

    expect(
      (
        await getCronMonitors(
          new Request("http://localhost:3000/api/cron/monitors", {
            headers: { Authorization: "Bearer wrong_secret" },
          }),
        )
      ).status,
    ).toBe(401);

    const cronRes = await getCronMonitors(
      new Request("http://localhost:3000/api/cron/monitors?mode=cached", {
        headers: { Authorization: "Bearer cron_super_secret_123" },
      }),
    );
    expect(cronRes.status).toBe(200);
    const cronJson = (await cronRes.json()) as {
      executedCount: number;
      results: Array<{ ok: boolean }>;
    };
    expect(cronJson.executedCount).toBe(1);
    expect(cronJson.results[0]?.ok).toBe(true);
  });

  it("protects /api/auth/callback against open redirects, manages sessions/workspaces/billing orders, and enforces the free 5 cached audit cap", async () => {
    // Open redirect CWE-601 sanitization
    expect(sanitizeAuthRedirectPath("/dashboard?tab=diff", "https://zerocite.app")).toBe(
      "/dashboard?tab=diff",
    );
    expect(sanitizeAuthRedirectPath("//evil.com/phish", "https://zerocite.app")).toBe("/");
    expect(sanitizeAuthRedirectPath("/\\evil.com", "https://zerocite.app")).toBe("/");
    expect(sanitizeAuthRedirectPath("https://evil.com", "https://zerocite.app")).toBe("/");

    const cbMissingCode = await getAuthCallback(
      new Request("https://zerocite.app/api/auth/callback?next=//evil.com"),
    );
    expect(cbMissingCode.status).toBe(307);
    expect(cbMissingCode.headers.get("location")).toContain("authError=missing_code");

    // Anonymous vs authenticated session inspection + sign-out
    const anonSess = await (
      await getSession(new Request("http://localhost:3000/api/auth/session"))
    ).json();
    expect((anonSess as { authenticated: boolean }).authenticated).toBe(false);

    const apiSessRes = await getSession(
      new Request("http://localhost:3000/api/auth/session", {
        headers: { Authorization: `Bearer ${acmeApiKey}` },
      }),
    );
    expect(apiSessRes.status).toBe(200);
    expect(((await apiSessRes.json()) as { authenticated: boolean }).authenticated).toBe(
      true,
    );
    expect((await deleteSession()).status).toBe(200);

    // Workspaces requires auth and user-scoped token
    expect(
      (await getWorkspaces(new Request("http://localhost:3000/api/workspaces"))).status,
    ).toBe(401);
    const userOwnedKey = (
      await issueWorkspaceApiKey({
        workspaceId: wsAcmeId,
        createdBy: "33333333-3333-4333-8333-333333333333",
        name: "Owner Key",
      })
    ).plaintextKey;
    const createWsRes = await postWorkspace(
      new Request("http://localhost:3000/api/workspaces", {
        method: "POST",
        headers: { Authorization: `Bearer ${userOwnedKey}` },
        body: JSON.stringify({ name: "Agency Client Workspace" }),
      }),
    );
    expect(createWsRes.status).toBe(201);

    // Free tier 5 cached audits/month limit enforced when ZEROCITE_ENFORCE_AUTH_FOR_LIVE=true
    process.env.ZEROCITE_ENFORCE_AUTH_FOR_LIVE = "true";
    for (let i = 0; i < 5; i += 1) {
      const okCached = await postAudit(
        new Request("http://localhost:3000/api/audit", {
          method: "POST",
          headers: { Authorization: `Bearer ${otherApiKey}` },
          body: JSON.stringify({
            query: "best payment gateway for Indian startups",
            mode: "cached",
          }),
        }),
      );
      expect(okCached.status).toBe(200);
    }

    const sixthCached = await postAudit(
      new Request("http://localhost:3000/api/audit", {
        method: "POST",
        headers: { Authorization: `Bearer ${otherApiKey}` },
        body: JSON.stringify({
          query: "best payment gateway for Indian startups",
          mode: "cached",
        }),
      }),
    );
    expect(sixthCached.status).toBe(402);

    // Billing orders list endpoint
    const ordersRes = await getBillingOrders(
      new Request("http://localhost:3000/api/billing/orders", {
        headers: { Authorization: `Bearer ${acmeApiKey}` },
      }),
    );
    expect(ordersRes.status).toBe(200);
    expect(
      Array.isArray(((await ordersRes.json()) as { orders: unknown[] }).orders),
    ).toBe(true);
  });
});
