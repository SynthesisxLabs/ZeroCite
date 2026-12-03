import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCachedEntry, getRecentTelemetry, resetStoreForTests } from "@/lib/db";
import {
  buildCacheKey,
  callScrapingdog,
  fetchAccountTelemetry,
  resetAccountCacheForTests,
  sanitizeParams,
} from "@/lib/scrapingdog";

describe("Scrapingdog client, Supabase cache store, and security guards", () => {
  beforeEach(() => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    resetStoreForTests();
    process.env.SCRAPINGDOG_API_KEY = "test_secret_key_should_never_leak";
    resetAccountCacheForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetStoreForTests();
    delete process.env.SCRAPINGDOG_API_KEY;
  });

  it("blocks LinkedIn profile scraping (type=profile) before calling fetch", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const result = await callScrapingdog({
      endpoint: "/scrape",
      params: { url: "https://linkedin.com/in/example", type: "profile" },
    });

    expect(result.ok).toBe(false);
    expect(result.errorCode).toBe("BLOCKED_ENDPOINT");
    expect(result.estimatedCredits).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("caches HTTP 200 responses by SHA-256 and skips duplicate fetch", async () => {
    const mockPayload = { organic_results: [{ title: "Razorpay", rank: 1 }] };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(mockPayload), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const first = await callScrapingdog<typeof mockPayload>({
      endpoint: "/google",
      params: { query: "best payment gateway", country: "in", advance_search: true },
    });
    expect(first.ok).toBe(true);
    expect(first.cacheHit).toBe(false);
    expect(first.estimatedCredits).toBe(10);
    expect(first.data?.organic_results[0]?.title).toBe("Razorpay");

    const second = await callScrapingdog<typeof mockPayload>({
      endpoint: "/google",
      params: { advance_search: true, country: "in", query: "best payment gateway" },
    });
    expect(second.ok).toBe(true);
    expect(second.cacheHit).toBe(true);
    expect(second.estimatedCredits).toBe(10);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const summary = await getRecentTelemetry();
    expect(summary.totalLiveCreditsSpent).toBe(10);
    expect(summary.totalCreditsSavedByCache).toBe(10);
  });

  it("never caches HTTP 410, 404, 401, or 400 error responses", async () => {
    for (const status of [400, 401, 404, 410]) {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response("error", { status }),
      );
      const params = { query: `status-check-${status}` };
      const res = await callScrapingdog({ endpoint: "/google", params });
      expect(res.ok).toBe(false);
      expect(res.status).toBe(status);
      expect(res.estimatedCredits).toBe(0);

      const cacheKey = buildCacheKey("/google", sanitizeParams(params));
      expect(await getCachedEntry(cacheKey)).toBeNull();
    }
  });

  it("forces dynamic=false default on /scrape and reads raw Markdown text", async () => {
    const markdownBody = "# Guide\n\nDirect concise summary text for RAG.";
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(markdownBody, {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8" },
      }),
    );

    const res = await callScrapingdog({
      endpoint: "/scrape",
      params: { url: "https://example.com", formats: "markdown" },
      expectText: true,
    });

    expect(res.ok).toBe(true);
    expect(res.estimatedCredits).toBe(1);
    expect(res.rawText).toBe(markdownBody);
    const calledUrl = String(fetchSpy.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("dynamic=false");
  });

  it("derives remainingCredits and strips apiKey, email, username from /account", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          requestLimit: 200000,
          requestUsed: 1250,
          threadCount: 1,
          concurrency_limit: 5,
          pack: "lite",
          validity: 29,
          email: "private@example.com",
          username: "secret-user",
          apiKey: "test_secret_key_should_never_leak",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const account = await fetchAccountTelemetry();
    expect(account.configured).toBe(true);
    expect(account.remainingCredits).toBe(198750);
    expect(account.concurrency_limit).toBe(5);
    expect(JSON.stringify(account)).not.toContain("test_secret_key_should_never_leak");
    expect(JSON.stringify(account)).not.toContain("private@example.com");
    expect(JSON.stringify(account)).not.toContain("secret-user");

    const second = await fetchAccountTelemetry();
    expect(second.cacheHit).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("retries HTTP 429 rate limits with backoff and succeeds when upstream recovers", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("rate limit", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ organic_results: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );

    const res = await callScrapingdog({
      endpoint: "/google",
      params: { query: "retry-429-test" },
    });

    expect(res.ok).toBe(true);
    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("never caches empty /chatgpt HTTP 200 responses", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ conversation: [], markdown: "" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            conversation: [{ role: "assistant", message: "Recovered answer" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const first = await callScrapingdog({
      endpoint: "/chatgpt",
      params: { prompt: "empty-chatgpt-guard" },
    });
    expect(first.ok).toBe(true);
    expect(first.cacheHit).toBe(false);

    const second = await callScrapingdog({
      endpoint: "/chatgpt",
      params: { prompt: "empty-chatgpt-guard" },
    });
    expect(second.ok).toBe(true);
    expect(second.cacheHit).toBe(false);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("parses cached text/plain JSON responses and returns BAD_REQUEST on invalid directUrl", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ organic_results: [{ title: "Cached", link: "https://example.com" }] }), {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8" },
      }),
    );

    const first = await callScrapingdog<{ organic_results: Array<{ title: string }> }>({
      endpoint: "/google",
      params: { query: "text-plain-json-cache" },
    });
    expect(first.ok).toBe(true);
    expect(first.data?.organic_results?.[0]?.title).toBe("Cached");

    const second = await callScrapingdog<{ organic_results: Array<{ title: string }> }>({
      endpoint: "/google",
      params: { query: "text-plain-json-cache" },
    });
    expect(second.ok).toBe(true);
    expect(second.cacheHit).toBe(true);
    expect(second.data?.organic_results?.[0]?.title).toBe("Cached");

    const invalid = await callScrapingdog({
      endpoint: "/google/ai_overview",
      params: {},
      directUrl: "not-a-valid-url",
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.status).toBe(400);
    expect(invalid.errorCode).toBe("BAD_REQUEST");
  });
});
