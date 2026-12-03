import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getAccount } from "@/app/api/account/route";
import { POST as postAudit } from "@/app/api/audit/route";
import { GET as getTelemetry } from "@/app/api/telemetry/route";
import { resetStoreForTests } from "@/lib/db";
import { resetAccountCacheForTests } from "@/lib/scrapingdog";

describe("Next.js App Router API routes (/api/account, /api/telemetry, /api/audit)", () => {
  beforeEach(() => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    resetStoreForTests();
    delete process.env.SCRAPINGDOG_API_KEY;
    resetAccountCacheForTests();
  });

  afterEach(() => {
    resetStoreForTests();
    delete process.env.SCRAPINGDOG_API_KEY;
  });

  it("GET /api/account gracefully indicates offline demo mode when SCRAPINGDOG_API_KEY is unset", async () => {
    const res = await getAccount(new Request("http://localhost:3000/api/account"));
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.configured).toBe(false);
    expect(json.remainingCredits).toBeNull();
  });

  it("GET /api/telemetry returns Supabase/memory session logs & credit savings safely", async () => {
    const res = await getTelemetry(
      new Request("http://localhost:3000/api/telemetry?limit=20"),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(Array.isArray(json.logs)).toBe(true);
    expect(typeof json.totalLiveCreditsSpent).toBe("number");
  });

  it("POST /api/audit rejects empty queries with 400 and unknown cached queries with 404", async () => {
    const badRes = await postAudit(
      new Request("http://localhost:3000/api/audit", {
        method: "POST",
        body: JSON.stringify({ query: "a", mode: "cached" }),
      }),
    );
    expect(badRes.status).toBe(400);

    const missingCached = await postAudit(
      new Request("http://localhost:3000/api/audit", {
        method: "POST",
        body: JSON.stringify({
          query: "completely custom nonexistent query 12345",
          mode: "cached",
        }),
      }),
    );
    expect(missingCached.status).toBe(404);
  });

  it("POST /api/audit hydrates Preset 1 cleanly in cached mode with 0 estimated credits", async () => {
    const res = await postAudit(
      new Request("http://localhost:3000/api/audit", {
        method: "POST",
        body: JSON.stringify({
          query: "best payment gateway for Indian startups",
          targetDomain: "razorpay.com",
          competitorDomain: "cashfree.com",
          country: "in",
          mode: "cached",
        }),
      }),
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      totalEstimatedCredits: number;
      topParadoxDomain: { domain: string } | null;
      passageDiff: { simulatedAfterScore: number; agentPrompt: string };
      preview: { organicResults: unknown[]; aiModeRefs: unknown[] };
      rawPayloads?: { google?: unknown };
    };
    expect(json.totalEstimatedCredits).toBe(0);
    expect(json.topParadoxDomain?.domain).toBe("razorpay.com");
    expect(json.passageDiff.simulatedAfterScore).toBeGreaterThanOrEqual(5);
    expect(json.passageDiff.agentPrompt).toContain("Cursor / Claude Code");
    expect(json.preview.organicResults.length).toBeGreaterThan(0);
    expect(json.rawPayloads?.google).toBeTruthy();
  });

  it("POST /api/audit returns clean 401 notice when Live Run is clicked without SCRAPINGDOG_API_KEY", async () => {
    const res = await postAudit(
      new Request("http://localhost:3000/api/audit", {
        method: "POST",
        body: JSON.stringify({
          query: "best payment gateway for Indian startups",
          country: "in",
          mode: "live",
        }),
      }),
    );

    expect(res.status).toBe(401);
    const json = (await res.json()) as { error?: string };
    expect(json.error).toContain("SCRAPINGDOG_API_KEY");
  });
});
