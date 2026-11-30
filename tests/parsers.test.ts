import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { collectFourSurfacesLive } from "@/lib/collector";
import { closeDbForTests } from "@/lib/db";
import {
  normalizeDomain,
  parseAiMode,
  parseChatGpt,
  parseGoogleSearch,
} from "@/lib/parsers";

describe("Scrapingdog schema parsers & 4-surface collector", () => {
  beforeEach(() => {
    process.env.CITEDIFF_DB_PATH = ":memory:";
    process.env.SCRAPINGDOG_API_KEY = "mock-key-for-parser-tests";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    closeDbForTests();
    delete process.env.CITEDIFF_DB_PATH;
    delete process.env.SCRAPINGDOG_API_KEY;
  });

  it("normalizes apex domains including multi-part ccTLDs cleanly", () => {
    expect(normalizeDomain("https://www.Razorpay.com/payment-gateway/")).toBe(
      "razorpay.com",
    );
    expect(normalizeDomain("docs.cashfree.com")).toBe("cashfree.com");
    expect(normalizeDomain("https://www.example.co.in/pricing")).toBe(
      "example.co.in",
    );
  });

  it("parses singular discussion_and_forums and BOTH peopleAlsoAsk / people_also_ask shapes", () => {
    const parsedCamel = parseGoogleSearch({
      organic_data: [
        { position: 1, title: "Target", link: "https://target.com/page" },
      ],
      discussion_and_forums: [
        {
          title: "Reddit Thread",
          link: "https://www.reddit.com/r/saas/1",
          source: "Reddit",
          extensions: ["24 comments"],
        },
      ],
      peopleAlsoAsk: [
        {
          question: "How much does it cost?",
          snippet: "1.95% per card transaction.",
          link: "https://winner.com/pricing",
        },
      ],
      inline_shopping: [
        { title: "Whey 1kg", price: "₹2,499", extracted_price: 2499, source: "Avvatar" },
      ],
    });

    expect(parsedCamel.organicResults[0]?.domain).toBe("target.com");
    expect(parsedCamel.discussionAndForums).toHaveLength(1);
    expect(parsedCamel.peopleAlsoAsk[0]?.snippet).toContain("1.95%");
    expect(parsedCamel.inlineShopping[0]?.extractedPrice).toBe(2499);

    const parsedSnake = parseGoogleSearch({
      people_also_ask: [
        {
          question: "Is UPI free?",
          answers: "Zero MDR under NPCI rules.",
        },
      ],
    });
    expect(parsedSnake.peopleAlsoAsk[0]?.question).toBe("Is UPI free?");
    expect(parsedSnake.peopleAlsoAsk[0]?.snippet).toContain("Zero MDR");
  });

  it("ignores missing reconstructed_markdown in /google/ai_mode and extracts hidden references + shopping_results", () => {
    const aiMode = parseAiMode({
      text_blocks: [
        { type: "heading", snippet: "Top Whey Under 3000" },
        { type: "list", items: [{ text: "Avvatar 1kg — ₹2,499" }] },
      ],
      references: [
        {
          index: 1,
          title: "Trustified",
          link: "https://trustified.in/whey",
          source: "Trustified",
        },
      ],
      shopping_results: [
        {
          position: 1,
          title: "Avvatar Whey 1kg",
          price: "₹2,499",
          source: "Avvatar",
          rating: 4.7,
        },
      ],
    });

    expect(aiMode.answerText).toContain("## Top Whey Under 3000");
    expect(aiMode.references[0]?.domain).toBe("trustified.in");
    expect(aiMode.shoppingResults[0]?.missingAttributes).toContain("reviewCount");
  });

  it("extracts ChatGPT mentions strictly from conversation[] blocks without top-level citations", () => {
    const parsed = parseChatGpt(
      {
        conversation: [
          { role: "user", message: "best gateway?" },
          {
            role: "assistant",
            response: [
              {
                type: "paragraph",
                text: "Founders love Cashfree (https://www.cashfree.com/pricing) and ClearTax comparisons.",
              },
              {
                type: "bullet_list",
                items: [{ text: "PayU is solid for enterprise cards." }],
              },
            ],
          },
        ],
      },
      ["razorpay.com", "cashfree.com", "cleartax.in"],
    );

    expect(parsed.extractedDomains).toContain("cashfree.com");
    expect(parsed.extractedDomains).toContain("cleartax.in");
    expect(parsed.extractedDomains).not.toContain("razorpay.com");
  });

  it("resolves deferred /google/ai_overview scrapingdog_link immediately and degrades gracefully if /chatgpt returns 410", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes("/google/ai_overview")) {
          return new Response(
            JSON.stringify({
              text_blocks: [{ type: "paragraph", snippet: "Deferred AIO answer." }],
              references: [
                {
                  index: 1,
                  title: "Winner Doc",
                  link: "https://winner.io/guide",
                  source: "Winner",
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (url.includes("/google/ai_mode")) {
          return new Response(
            JSON.stringify({
              text_blocks: [{ type: "paragraph", snippet: "AI Mode answer." }],
              references: [],
              shopping_results: [],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (url.includes("/chatgpt")) {
          return new Response("no content", { status: 410 });
        }
        return new Response(
          JSON.stringify({
            organic_results: [
              { rank: 1, title: "Target", link: "https://target.io/post" },
            ],
            ai_overview: {
              url: "https://google.com/aio-temp",
              scrapingdog_link:
                "https://api.scrapingdog.com/google/ai_overview?url=temp123",
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      });

    const collected = await collectFourSurfacesLive({
      query: "deferred aio test",
      country: "in",
      targetDomain: "target.io",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(4);
    expect(collected.aiOverview.answerText).toContain("Deferred AIO answer.");
    expect(collected.aiOverview.references[0]?.domain).toBe("winner.io");
    const chatMeta = collected.surfacesMeta.find((s) => s.surface === "chatgpt");
    expect(chatMeta?.status).toBe("ERROR");
    expect(chatMeta?.httpStatus).toBe(410);
  });

  it("retries /chatgpt with minimal prompt param if optional params return HTTP 400 and preserves includeRaw", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/chatgpt")) {
        if (url.includes("web_search=true")) {
          return new Response("unsupported param", { status: 400 });
        }
        return new Response(
          JSON.stringify({
            conversation: [
              {
                role: "assistant",
                response: [{ type: "paragraph", text: "Recommend target.io." }],
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ organic_results: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const collected = await collectFourSurfacesLive({
      query: "chatgpt 400 fallback",
      country: "in",
      includeRaw: true,
    });

    expect(collected.chatGpt.assistantMarkdown).toContain("Recommend target.io.");
    expect(collected.rawPayloads?.chatGpt).toBeTruthy();
    expect(collected.rawPayloads?.google).toBeTruthy();
  });
});
