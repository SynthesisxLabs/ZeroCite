import type {
  AiReferenceItem,
  ChatGptMention,
  ForumDiscussionItem,
  OrganicResultItem,
  ParsedAiSurface,
  ParsedChatGpt,
  ParsedGoogleSearch,
  PeopleAlsoAskItem,
  ShoppingOfferItem,
  SupportedCountry,
} from "./geo/types";

export interface CountryLocaleConfig {
  country: SupportedCountry;
  googleDomain: string;
  language: string;
  chatgptCountry: string;
  currency: string;
}

const COUNTRY_CONFIGS: Record<string, CountryLocaleConfig> = {
  in: {
    country: "in",
    googleDomain: "google.co.in",
    language: "en",
    chatgptCountry: "IN",
    currency: "INR",
  },
  us: {
    country: "us",
    googleDomain: "google.com",
    language: "en",
    chatgptCountry: "US",
    currency: "USD",
  },
  uk: {
    country: "uk",
    googleDomain: "google.co.uk",
    language: "en",
    chatgptCountry: "GB",
    currency: "GBP",
  },
  gb: {
    country: "uk",
    googleDomain: "google.co.uk",
    language: "en",
    chatgptCountry: "GB",
    currency: "GBP",
  },
};

const SECOND_LEVEL_SUFFIXES = new Set([
  "co.in",
  "org.in",
  "net.in",
  "co.uk",
  "org.uk",
  "ac.uk",
  "com.au",
]);

/**
 * Resolves country parameter safely with `in` as the hackathon default.
 */
export function resolveCountryConfig(rawCountry?: string): CountryLocaleConfig {
  const key = (rawCountry ?? "in").trim().toLowerCase();
  return COUNTRY_CONFIGS[key] ?? COUNTRY_CONFIGS.in;
}

/**
 * Normalizes any URL or domain string to a lowercase apex hostname without `www.`.
 */
export function normalizeDomain(input: string | undefined | null): string {
  if (!input) return "";
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return "";

  try {
    const withScheme = /^[a-z]+:\/\//.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const hostname = new URL(withScheme).hostname.replace(/^www\./, "");
    const parts = hostname.split(".").filter(Boolean);
    if (parts.length <= 2) return hostname;

    const tailTwo = parts.slice(-2).join(".");
    if (SECOND_LEVEL_SUFFIXES.has(tailTwo) && parts.length >= 3) {
      return parts.slice(-3).join(".");
    }
    return tailTwo;
  } catch {
    return trimmed
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0]
      .split("?")[0]
      .trim();
  }
}

/**
 * Derives a clean brand token from an apex domain (e.g. `razorpay.com` -> `razorpay`).
 */
export function brandStemFromDomain(domain: string): string {
  const clean = normalizeDomain(domain);
  const firstLabel = clean.split(".")[0] ?? "";
  return firstLabel.length >= 3 ? firstLabel : clean;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const cleaned = Number(value.replace(/[^0-9.-]/g, ""));
    if (Number.isFinite(cleaned) && value.trim() !== "") return cleaned;
  }
  return undefined;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/**
 * Flattens Scrapingdog `text_blocks` arrays (paragraphs, headings, lists) into plain Markdown/text.
 */
export function flattenTextBlocks(blocks: unknown): string {
  const lines: string[] = [];
  for (const rawBlock of asArray(blocks)) {
    const block = asRecord(rawBlock);
    if (!block) {
      if (typeof rawBlock === "string" && rawBlock.trim()) {
        lines.push(rawBlock.trim());
      }
      continue;
    }

    const type = asString(block.type).toLowerCase();
    const text =
      asString(block.snippet) ||
      asString(block.text) ||
      asString(block.title) ||
      asString(block.answer);

    if (text) {
      if (type === "heading") {
        lines.push(`## ${text}`);
      } else {
        lines.push(text);
      }
    }

    for (const rawItem of asArray(block.items ?? block.list)) {
      const itemObj = asRecord(rawItem);
      if (itemObj) {
        const itemText =
          asString(itemObj.snippet) ||
          asString(itemObj.text) ||
          asString(itemObj.title);
        if (itemText) lines.push(`- ${itemText}`);
      } else if (typeof rawItem === "string" && rawItem.trim()) {
        lines.push(`- ${rawItem.trim()}`);
      }
    }
  }
  return lines.join("\n\n").trim();
}

function parseReferences(rawRefs: unknown): AiReferenceItem[] {
  return asArray(rawRefs).flatMap((item, idx): AiReferenceItem[] => {
    const rec = asRecord(item);
    if (!rec) return [];
    const link = asString(rec.link) || asString(rec.url);
    if (!link) return [];
    const source = asString(rec.source) || normalizeDomain(link);
    return [
      {
        index: asNumber(rec.index) ?? idx + 1,
        title: asString(rec.title) || source,
        link,
        snippet: asString(rec.snippet),
        source,
        domain: normalizeDomain(link),
        favicon: asString(rec.favicon) || undefined,
        thumbnail: asString(rec.thumbnail) || undefined,
      },
    ];
  });
}

function parseShoppingItems(
  rawList: unknown,
  surface: ShoppingOfferItem["surface"],
): ShoppingOfferItem[] {
  return asArray(rawList).flatMap((item, idx): ShoppingOfferItem[] => {
    const rec = asRecord(item);
    if (!rec) return [];
    const title = asString(rec.title);
    if (!title) return [];
    const link = asString(rec.link) || undefined;
    const price = asString(rec.price) || "Unlisted";
    const extractedPrice =
      asNumber(rec.extracted_price) ?? asNumber(rec.price);
    const source =
      asString(rec.source) || asString(rec.merchant) || "Unknown seller";
    const rating = asNumber(rec.rating);
    const reviews = asNumber(rec.reviews);

    const missingAttributes: string[] = [];
    if (!extractedPrice || extractedPrice <= 0) {
      missingAttributes.push("Offer.price");
    }
    if (!rating) missingAttributes.push("AggregateRating");
    if (!reviews) missingAttributes.push("reviewCount");

    return [
      {
        surface,
        position: asNumber(rec.position) ?? idx + 1,
        title,
        price,
        extractedPrice,
        source,
        link,
        domain: link ? normalizeDomain(link) : undefined,
        rating,
        reviews,
        missingAttributes,
      },
    ];
  });
}

/**
 * Parses `/google` JSON payload using verified Scrapingdog keys + fallbacks.
 */
export function parseGoogleSearch(payload: unknown): ParsedGoogleSearch {
  const root = asRecord(payload) ?? {};

  const organicRaw =
    asArray(root.organic_results).length > 0
      ? asArray(root.organic_results)
      : asArray(root.organic_data);

  const organicResults: OrganicResultItem[] = organicRaw
    .flatMap((item, idx): OrganicResultItem[] => {
      const rec = asRecord(item);
      if (!rec) return [];
      const link = asString(rec.link);
      if (!link) return [];
      return [
        {
          rank: asNumber(rec.rank) ?? asNumber(rec.position) ?? idx + 1,
          title: asString(rec.title) || link,
          link,
          displayedLink: asString(rec.displayed_link) || undefined,
          snippet: asString(rec.snippet),
          domain: normalizeDomain(link),
        },
      ];
    })
    .slice(0, 10);

  // Use singular `discussion_and_forums` per Scrapingdog `/google` schema.
  const discussionAndForums: ForumDiscussionItem[] = asArray(
    root.discussion_and_forums,
  ).flatMap((item): ForumDiscussionItem[] => {
    const rec = asRecord(item);
    if (!rec) return [];
    const link = asString(rec.link);
    if (!link) return [];
    const domain = normalizeDomain(link);
    return [
      {
        title: asString(rec.title) || asString(rec.source) || domain,
        link,
        source: asString(rec.source) || domain,
        snippet: asString(rec.snippet),
        domain,
        extensions: asArray(rec.extensions)
          .filter((ext): ext is string => typeof ext === "string")
          .slice(0, 6),
        date: asString(rec.date) || undefined,
        comments: asNumber(rec.comments),
      },
    ];
  });

  // Accept BOTH camelCase `peopleAlsoAsk` and snake_case `people_also_ask`.
  const rawPaa =
    asArray(root.peopleAlsoAsk).length > 0
      ? asArray(root.peopleAlsoAsk)
      : asArray(root.people_also_ask);

  const peopleAlsoAsk: PeopleAlsoAskItem[] = rawPaa.flatMap(
    (item): PeopleAlsoAskItem[] => {
      const rec = asRecord(item);
      if (!rec) return [];
      const question = asString(rec.question);
      if (!question) return [];
      const link = asString(rec.link) || undefined;
      return [
        {
          question,
          snippet: asString(rec.snippet) || asString(rec.answers),
          title: asString(rec.title) || undefined,
          link,
          domain: link ? normalizeDomain(link) : undefined,
        },
      ];
    },
  );

  const inlineShopping = parseShoppingItems(
    root.inline_shopping,
    "google_inline",
  );

  let inlineAiOverview: ParsedAiSurface | null = null;
  let aiOverviewTriggerUrl: string | undefined;

  const aioRec = asRecord(root.ai_overview);
  if (aioRec) {
    const hasInline =
      asArray(aioRec.text_blocks).length > 0 ||
      asArray(aioRec.references).length > 0;
    if (hasInline) {
      inlineAiOverview = parseAiOverview(aioRec);
    } else {
      const trigger =
        asString(aioRec.scrapingdog_link) || asString(aioRec.url);
      if (trigger) aiOverviewTriggerUrl = trigger;
    }
  }

  return {
    organicResults,
    discussionAndForums,
    peopleAlsoAsk,
    inlineShopping,
    inlineAiOverview,
    aiOverviewTriggerUrl,
  };
}

/**
 * Parses `/google/ai_overview` response (`text_blocks` + `references`).
 */
export function parseAiOverview(payload: unknown): ParsedAiSurface {
  const root = asRecord(payload) ?? {};
  const inner = asRecord(root.ai_overview) ?? root;
  return {
    answerText: flattenTextBlocks(inner.text_blocks),
    references: parseReferences(inner.references),
    shoppingResults: [],
    inlineImagesCount: asArray(inner.inline_images).length,
    inlineVideosCount: asArray(inner.inline_videos).length,
  };
}

/**
 * Parses `/google/ai_mode` response (`text_blocks`, `references`, `shopping_results`).
 */
export function parseAiMode(payload: unknown): ParsedAiSurface {
  const root = asRecord(payload) ?? {};
  return {
    answerText: flattenTextBlocks(root.text_blocks),
    references: parseReferences(root.references),
    shoppingResults: parseShoppingItems(root.shopping_results, "google_ai_mode"),
    inlineImagesCount: asArray(root.inline_images).length,
    inlineVideosCount: asArray(root.inline_videos).length,
  };
}

/**
 * Parses `/chatgpt` `conversation[]` array without expecting top-level `citations`/`links`.
 */
export function parseChatGpt(
  payload: unknown,
  candidateDomains: string[] = [],
): ParsedChatGpt {
  const root = asRecord(payload) ?? {};
  const chunks: string[] = [];

  for (const turnRaw of asArray(root.conversation)) {
    const turn = asRecord(turnRaw);
    if (!turn) continue;
    const role = asString(turn.role).toLowerCase();
    if (role && role !== "assistant") continue;

    if (typeof turn.message === "string" && turn.message.trim()) {
      chunks.push(turn.message.trim());
    }
    const responseBlocksText = flattenTextBlocks(turn.response);
    if (responseBlocksText) {
      chunks.push(responseBlocksText);
    }
  }

  const assistantMarkdown = chunks.join("\n\n").trim();
  const urlMatches = assistantMarkdown.match(/https?:\/\/[^\s)>\]"']+/gi) ?? [];
  const extractedUrls = Array.from(
    new Set(urlMatches.map((u) => u.replace(/[.,;]+$/, ""))),
  );

  const extractedDomainSet = new Set<string>(
    extractedUrls.map((u) => normalizeDomain(u)).filter(Boolean),
  );

  // Also detect bare domain references like `razorpay.com` or `reddit.com` inside text.
  const bareDomains =
    assistantMarkdown.match(
      /\b([a-z0-9-]{2,}\.(?:com|in|io|ai|org|co|net|co\.in|co\.uk))\b/gi,
    ) ?? [];
  for (const d of bareDomains) {
    const normalized = normalizeDomain(d);
    if (normalized) extractedDomainSet.add(normalized);
  }

  const lowerAnswer = assistantMarkdown.toLowerCase();
  const mentions: ChatGptMention[] = [];
  const seenMentionDomains = new Set<string>();

  for (const url of extractedUrls) {
    const dom = normalizeDomain(url);
    if (dom && !seenMentionDomains.has(dom)) {
      seenMentionDomains.add(dom);
      mentions.push({
        domain: dom,
        matchedBy: "url",
        matchedTerm: url,
        snippet: extractContextWindow(assistantMarkdown, dom),
      });
    }
  }

  for (const rawDomain of candidateDomains) {
    const domain = normalizeDomain(rawDomain);
    if (!domain || seenMentionDomains.has(domain)) continue;

    if (lowerAnswer.includes(domain)) {
      seenMentionDomains.add(domain);
      mentions.push({
        domain,
        matchedBy: "url",
        matchedTerm: domain,
        snippet: extractContextWindow(assistantMarkdown, domain),
      });
      continue;
    }

    const stem = brandStemFromDomain(domain);
    if (stem.length >= 4) {
      const regex = new RegExp(`\\b${escapeRegExp(stem)}\\b`, "i");
      const match = assistantMarkdown.match(regex);
      if (match) {
        seenMentionDomains.add(domain);
        extractedDomainSet.add(domain);
        mentions.push({
          domain,
          matchedBy: "brand",
          matchedTerm: match[0],
          snippet: extractContextWindow(assistantMarkdown, match[0]),
        });
      }
    }
  }

  return {
    assistantMarkdown,
    extractedUrls,
    extractedDomains: Array.from(extractedDomainSet),
    mentions,
  };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractContextWindow(text: string, term: string): string {
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx === -1) return text.slice(0, 140);
  const start = Math.max(0, idx - 45);
  const end = Math.min(text.length, idx + term.length + 95);
  return text.slice(start, end).replace(/\s+/g, " ").trim();
}
