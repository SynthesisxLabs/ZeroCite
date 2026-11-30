import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAudit, POST as postAudit } from "@/app/api/audit/route";
import {
  GET as getBillingStatus,
  POST as postCreatePaymentLink,
} from "@/app/api/billing/create-link/route";
import { POST as postExport } from "@/app/api/export/route";
import { GET as getStudioImages } from "@/app/api/media/images/route";
import { GET as getStudioVideos } from "@/app/api/media/videos/route";
import { GET as getMonitors, POST as postMonitor } from "@/app/api/monitors/route";
import { POST as postPrompts } from "@/app/api/prompts/route";
import { GET as getStudioScrape } from "@/app/api/studio/scrape/route";
import { POST as postRazorpayWebhook } from "@/app/api/webhooks/razorpay/route";
import {
  verifyRazorpayCallbackSignature,
  verifyRazorpayWebhookSignature,
} from "@/lib/billing";
import {
  getSubscriptionByKey,
  resetStoreForTests,
} from "@/lib/db";
import {
  getSupabaseAdminClient,
  isSupabaseServerConfigured,
  resetSupabaseAdminClientForTests,
} from "@/lib/supabase";

describe("Phase 2 Supabase backend, Studio APIs, Exports, Prompts & Razorpay Billing", () => {
  beforeEach(() => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.SCRAPINGDOG_API_KEY = "mock-phase2-scrapingdog-key";
    resetStoreForTests();
    resetSupabaseAdminClientForTests();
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
  });

  it("gracefully falls back to memory store when SUPABASE_SERVICE_ROLE_KEY is absent", () => {
    expect(isSupabaseServerConfigured()).toBe(false);
    expect(getSupabaseAdminClient()).toBeNull();
  });

  it("persists audit runs (when persist=true), exports JSON/CSV/Markdown/PDF-spec, and builds Cursor/Claude/MCP handoffs", async () => {
    const auditRes = await postAudit(
      new Request("http://localhost:3000/api/audit", {
        method: "POST",
        body: JSON.stringify({
          query: "best payment gateway for Indian startups",
          targetDomain: "razorpay.com",
          competitorDomain: "cashfree.com",
          country: "in",
          mode: "cached",
          persist: true,
          workspaceKey: "team-l0qix",
        }),
      }),
    );
    expect(auditRes.status).toBe(200);
    const report = (await auditRes.json()) as { auditId: string };

    const historyRes = await getAudit(
      new Request("http://localhost:3000/api/audit?workspaceKey=team-l0qix"),
    );
    expect(historyRes.status).toBe(200);
    const historyJson = (await historyRes.json()) as {
      runs: Array<{ auditId: string }>;
    };
    expect(historyJson.runs[0]?.auditId).toBe(report.auditId);

    for (const format of ["json", "csv", "markdown", "pdf-spec"] as const) {
      const exportRes = await postExport(
        new Request("http://localhost:3000/api/export", {
          method: "POST",
          body: JSON.stringify({
            auditId: report.auditId,
            format,
          }),
        }),
      );
      expect(exportRes.status).toBe(200);
      expect(exportRes.headers.get("content-disposition")).toContain("attachment");
      const text = await exportRes.text();
      expect(text.length).toBeGreaterThan(50);
    }

    const promptRes = await postPrompts(
      new Request("http://localhost:3000/api/prompts", {
        method: "POST",
        body: JSON.stringify({ auditId: report.auditId }),
      }),
    );
    expect(promptRes.status).toBe(200);
    const prompts = (await promptRes.json()) as {
      cursorMdc: string;
      claudeCode: string;
      antigravityMcpJson: string;
    };
    expect(prompts.cursorMdc).toContain("globs: **/*.md");
    expect(prompts.claudeCode).toContain("razorpay.com");
    const mcp = JSON.parse(prompts.antigravityMcpJson) as { tool: string };
    expect(mcp.tool).toBe("zerocite_audit");
  });

  it("handles Scrapingdog Studio /google_images (10 cr), /google_videos (5 cr), and multi-format /scrape with caching", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes("/google_images")) {
          return new Response(
            JSON.stringify({
              images_results: [
                {
                  title: "Whey Gold 1kg",
                  image: "https://img.example.com/thumb.jpg",
                  original: "https://brand.com/whey.jpg",
                  source: "brand.com",
                  link: "https://brand.com/whey",
                  rank: 1,
                  is_product: true,
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (url.includes("/google_videos")) {
          return new Response(
            JSON.stringify({
              video_results: [
                {
                  title: "Payment Gateway Comparison 2026",
                  link: "https://youtube.com/watch?v=123",
                  duration: "08:15",
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            html: "<html><body><h1>Guide</h1></body></html>",
            markdown: "# Guide",
            links: ["https://example.com/pricing"],
            images: ["https://example.com/hero.png"],
            summary: "Concise pricing comparison.",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      });

    const imgRes1 = await getStudioImages(
      new Request("http://localhost:3000/api/media/images?query=whey+protein"),
    );
    expect(imgRes1.status).toBe(200);
    const imgJson1 = (await imgRes1.json()) as {
      estimatedCredits: number;
      images: Array<{ title: string }>;
    };
    expect(imgJson1.estimatedCredits).toBe(10);
    expect(imgJson1.images[0]?.title).toBe("Whey Gold 1kg");

    const vidRes = await getStudioVideos(
      new Request("http://localhost:3000/api/media/videos?query=payment+gateway"),
    );
    expect(vidRes.status).toBe(200);
    const vidJson = (await vidRes.json()) as {
      estimatedCredits: number;
      videos: Array<{ duration?: string }>;
    };
    expect(vidJson.estimatedCredits).toBe(5);
    expect(vidJson.videos[0]?.duration).toBe("08:15");

    const studioRes = await getStudioScrape(
      new Request(
        "http://localhost:3000/api/studio/scrape?url=https://example.com/guide",
      ),
    );
    expect(studioRes.status).toBe(200);
    const studioJson = (await studioRes.json()) as {
      html: string;
      summary: string;
      links: string[];
    };
    expect(studioJson.html).toContain("<h1>Guide</h1>");
    expect(studioJson.links).toContain("https://example.com/pricing");

    // Second image call hits cache (zero duplicate fetch)
    const imgRes2 = await getStudioImages(
      new Request("http://localhost:3000/api/media/images?query=whey+protein"),
    );
    const imgJson2 = (await imgRes2.json()) as { cacheHit: boolean };
    expect(imgJson2.cacheHit).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it("creates Razorpay Payment Links with callback_method=get and processes raw-body HMAC webhooks idempotently", async () => {
    const unconfigured = await postCreatePaymentLink(
      new Request("http://localhost:3000/api/billing/create-link", {
        method: "POST",
        body: JSON.stringify({ plan: "pro" }),
      }),
    );
    expect(unconfigured.status).toBe(503);

    process.env.RAZORPAY_KEY_ID = "rzp_test_key123";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret456";
    process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_789";

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "plink_test_001",
          short_url: "https://rzp.io/i/plink_test_001",
          reference_id: "zc_ws_acme_1",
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
        body: JSON.stringify({
          plan: "pro",
          workspaceKey: "acme",
          customerEmail: "founder@acme.in",
          callbackUrl: "https://zerocite.app/billing/success",
        }),
      }),
    );
    expect(createRes.status).toBe(201);
    const createJson = (await createRes.json()) as {
      paymentLinkId: string;
      shortUrl: string;
      amount: number;
    };
    expect(createJson.paymentLinkId).toBe("plink_test_001");
    expect(createJson.amount).toBe(199900);

    const sentPayload = JSON.parse(
      String(fetchSpy.mock.calls[0]?.[1]?.body ?? "{}"),
    ) as Record<string, unknown>;
    expect(sentPayload.callback_method).toBe("get");
    expect(sentPayload.callback_url).toBe("https://zerocite.app/billing/success");

    // Reject forged webhook signature
    const webhookBody = JSON.stringify({
      event: "payment_link.paid",
      payload: {
        payment_link: {
          entity: {
            id: "plink_test_001",
            reference_id: "zc_ws_acme_1",
            status: "paid",
            notes: { plan: "pro", workspaceKey: "acme" },
            customer: { email: "founder@acme.in" },
          },
        },
        payment: {
          entity: { id: "pay_test_999", email: "founder@acme.in" },
        },
      },
    });

    const badWebhook = await postRazorpayWebhook(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: {
          "x-razorpay-signature": "invalid_sig",
        },
        body: webhookBody,
      }),
    );
    expect(badWebhook.status).toBe(401);

    // Sign exact rawBody with HMAC SHA-256
    const validSig = crypto
      .createHmac("sha256", "whsec_test_789")
      .update(webhookBody)
      .digest("hex");

    expect(
      verifyRazorpayWebhookSignature(webhookBody, validSig, "whsec_test_789"),
    ).toBe(true);

    const okWebhook = await postRazorpayWebhook(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: {
          "x-razorpay-signature": validSig,
          "x-razorpay-event-id": "evt_razorpay_1",
        },
        body: webhookBody,
      }),
    );
    expect(okWebhook.status).toBe(200);
    const okJson = (await okWebhook.json()) as {
      handled: boolean;
      idempotentDuplicate: boolean;
      orderStatus: string;
    };
    expect(okJson.handled).toBe(true);
    expect(okJson.idempotentDuplicate).toBe(false);
    expect(okJson.orderStatus).toBe("paid");

    // Verify subscription entitlement granted
    const sub = await getSubscriptionByKey("workspace:acme");
    expect(sub.plan).toBe("pro");
    expect(sub.monthlyCreditQuota).toBe(2000);
    expect(sub.status).toBe("active");

    // Duplicate event replay must be idempotent
    const replayWebhook = await postRazorpayWebhook(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: {
          "x-razorpay-signature": validSig,
          "x-razorpay-event-id": "evt_razorpay_1",
        },
        body: webhookBody,
      }),
    );
    const replayJson = (await replayWebhook.json()) as {
      idempotentDuplicate: boolean;
    };
    expect(replayJson.idempotentDuplicate).toBe(true);

    // Billing status GET route
    const statusRes = await getBillingStatus(
      new Request(
        "http://localhost:3000/api/billing/create-link?subscriberKey=workspace:acme",
      ),
    );
    expect(statusRes.status).toBe(200);

    // Callback redirect signature helper check
    const cbSig = crypto
      .createHmac("sha256", "rzp_test_secret456")
      .update("plink_test_001|zc_ws_acme_1|paid|pay_test_999")
      .digest("hex");
    expect(
      verifyRazorpayCallbackSignature({
        paymentLinkId: "plink_test_001",
        paymentLinkReferenceId: "zc_ws_acme_1",
        paymentLinkStatus: "paid",
        paymentId: "pay_test_999",
        signature: cbSig,
      }),
    ).toBe(true);
  });

  it("creates and lists scheduled GEO monitors via /api/monitors", async () => {
    const createRes = await postMonitor(
      new Request("http://localhost:3000/api/monitors", {
        method: "POST",
        body: JSON.stringify({
          subscriberKey: "workspace:acme",
          query: "best payment gateway for Indian startups",
          targetDomain: "razorpay.com",
          cadence: "weekly",
        }),
      }),
    );
    expect(createRes.status).toBe(201);

    const listRes = await getMonitors(
      new Request(
        "http://localhost:3000/api/monitors?subscriberKey=workspace:acme",
      ),
    );
    expect(listRes.status).toBe(200);
    const json = (await listRes.json()) as {
      monitors: Array<{ query: string; cadence: string }>;
    };
    expect(json.monitors).toHaveLength(1);
    expect(json.monitors[0]?.cadence).toBe("weekly");
  });
});
