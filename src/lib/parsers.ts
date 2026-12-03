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
  "gov.in",
  "co.uk",
  "org.uk",
  "ac.uk",
  "gov.uk",
  "com.au",
  "org.au",
  "net.au",
  "edu.au",
  "gov.au",
  "co.jp",
  "com.br",
  "com.sg",
  "co.za",
  "co.nz",
  "com.mx",
  "org.mx",
  "co.id",
  "com.tr",
  "com.ar",
  "co.th",
  "com.tw",
  "com.hk",
  "com.my",
  "com.ph",
  "com.vn",
]);

const MULTI_TENANT_ROOTS = new Set([
  "github.io",
  "substack.com",
  "medium.com",
  "vercel.app",
  "netlify.app",
  "pages.dev",
  "myshopify.com",
  "wordpress.com",
  "blogspot.com",
  "webflow.io",
  "notion.site",
  "gitbook.io",
  "readthedocs.io",
]);

const CONTENT_SUBDOMAINS = new Set([
  "docs",
  "blog",
  "help",
  "support",
  "developer",
  "developers",
  "wiki",
  "kb",
  "community",
  "forum",
]);

const GENERIC_BRAND_STEMS = new Set([
  "best",
  "shop",
  "news",
  "tech",
  "guide",
  "health",
  "money",
  "smart",
  "cloud",
  "compare",
  "review",
  "reviews",
  "deals",
  "store",
  "blog",
  "home",
  "info",
  "fast",
  "free",
  "docs",
  "mail",
  "help",
  "wiki",
  "data",
]);

const SHORT_UPPERCASE_BLOCKLIST = new Set([
  "THE",
  "AND",
  "FOR",
  "ALL",
  "YOU",
  "CAN",
  "TOP",
  "NEW",
  "USE",
  "API",
  "SEO",
  "GEO",
  "FAQ",
  "LLM",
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
    const apex =
      SECOND_LEVEL_SUFFIXES.has(tailTwo) && parts.length >= 3
        ? parts.slice(-3).join(".")
        : tailTwo;

    // Preserve tenant subdomains (e.g. brand.github.io) and distinct content subdomains (docs.stripe.com).
    if (MULTI_TENANT_ROOTS.has(apex) && parts.length > apex.split(".").length) {
      return parts.slice(-(apex.split(".").length + 1)).join(".");
    }
    const apexLabelCount = apex.split(".").length;
    if (parts.length > apexLabelCount) {
      const sub = parts[parts.length - apexLabelCount - 1];
      if (sub && CONTENT_SUBDOMAINS.has(sub)) {
        return `${sub}.${apex}`;
      }
    }
    return apex;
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

  // Extract AEO Featured Snippet / Answer Box when present (0 extra credits).
  let answerBox: ParsedGoogleSearch["answerBox"] = null;
  const rawAnswerBox = asRecord(root.answer_box) ?? asRecord(root.featured_snippet);
  if (rawAnswerBox) {
    const abLink = asString(rawAnswerBox.link) || undefined;
    const abAnswer =
      asString(rawAnswerBox.answer) ||
      asString(rawAnswerBox.snippet) ||
      asString(rawAnswerBox.list);
    const abTitle = asString(rawAnswerBox.title) || undefined;
    if (abAnswer || abTitle || abLink) {
      answerBox = {
        type: asString(rawAnswerBox.type) || "featured_snippet",
        title: abTitle,
        answer: asString(rawAnswerBox.answer) || undefined,
        snippet: asString(rawAnswerBox.snippet) || abAnswer || undefined,
        link: abLink,
        domain: abLink ? normalizeDomain(abLink) : undefined,
      };
    }
  }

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
    answerBox,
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

const OPENAI_ASSET_HOSTS = new Set([
  "images.openai.com",
  "oaiusercontent.com",
  "cdn.oaistatic.com",
]);

function isOpenAiAssetUrl(rawUrl: string): boolean {
  const host = normalizeDomain(rawUrl);
  return OPENAI_ASSET_HOSTS.has(host) || rawUrl.includes("purpose=inline");
}

function stripMarkdownImagesAndPromptEcho(
  rawMarkdown: string,
  userPrompt: string,
): string {
  let cleaned = rawMarkdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (userPrompt) {
    const trimmedPrompt = userPrompt.trim();
    if (cleaned.toLowerCase().startsWith(trimmedPrompt.toLowerCase())) {
      cleaned = cleaned.slice(trimmedPrompt.length).trim();
    }
  }
  return cleaned;
}

/**
 * Parses `/chatgpt` `conversation[]` (`content` / `response` / `message`) and
 * top-level `markdown` (preserving `?utm_source=chatgpt.com` citation URLs while filtering OpenAI image CDNs).
 */
export function parseChatGpt(
  payload: unknown,
  candidateDomains: string[] = [],
): ParsedChatGpt {
  const root = asRecord(payload) ?? {};
  const chunks: string[] = [];
  const userPrompts: string[] = [];

  for (const turnRaw of asArray(root.conversation)) {
    const turn = asRecord(turnRaw);
    if (!turn) continue;
    const role = asString(turn.role).toLowerCase();

    if (role === "user") {
      if (typeof turn.content === "string" && turn.content.trim()) {
        userPrompts.push(turn.content.trim());
      } else if (typeof turn.message === "string" && turn.message.trim()) {
        userPrompts.push(turn.message.trim());
      }
      continue;
    }

    if (role && role !== "assistant") continue;

    if (typeof turn.message === "string" && turn.message.trim()) {
      chunks.push(turn.message.trim());
    }
    if (typeof turn.content === "string" && turn.content.trim()) {
      chunks.push(turn.content.trim());
    } else {
      const contentBlocksText = flattenTextBlocks(turn.content);
      if (contentBlocksText) {
        chunks.push(contentBlocksText);
      }
    }
    const responseBlocksText = flattenTextBlocks(turn.response);
    if (responseBlocksText) {
      chunks.push(responseBlocksText);
    }
  }

  const structuredText = chunks.join("\n\n").trim();
  const topLevelMarkdown = stripMarkdownImagesAndPromptEcho(
    asString(root.markdown),
    userPrompts[0] ?? "",
  );

  const assistantMarkdown = structuredText || topLevelMarkdown;
  const urlScanCorpus = [assistantMarkdown, topLevelMarkdown]
    .filter(Boolean)
    .join("\n\n");

  const urlMatches =
    urlScanCorpus.match(/https?:\/\/[^\s)>\]"']+/gi) ?? [];
  const extractedUrls = Array.from(
    new Set(
      urlMatches
        .map((u) => u.replace(/[.,;]+$/, ""))
        .filter((u) => !isOpenAiAssetUrl(u)),
    ),
  );

  const extractedDomainSet = new Set<string>(
    extractedUrls.map((u) => normalizeDomain(u)).filter(Boolean),
  );

  // Also detect bare domain references like `razorpay.com` or `rbi.org.in` inside text.
  const bareDomains =
    urlScanCorpus.match(
      /\b([a-z0-9-]{2,}\.(?:co\.in|org\.in|net\.in|gov\.in|co\.uk|org\.uk|ac\.uk|co\.jp|com\.au|com\.sg|com|in|io|ai|org|co|net|dev|edu|gov|app))\b/gi,
    ) ?? [];
  for (const d of bareDomains) {
    const normalized = normalizeDomain(d);
    if (normalized && !OPENAI_ASSET_HOSTS.has(normalized)) {
      extractedDomainSet.add(normalized);
    }
  }

  const mentions: ChatGptMention[] = [];
  const seenMentionDomains = new Set<string>();

  for (const url of extractedUrls) {
    const dom = normalizeDomain(url);
    if (dom && !seenMentionDomains.has(dom)) {
      seenMentionDomains.add(dom);
      const snippet = extractContextWindow(assistantMarkdown, dom);
      mentions.push({
        domain: dom,
        matchedBy: "url",
        matchedTerm: url,
        snippet,
        sentiment: classifyMentionSentiment(snippet),
      });
    }
  }

  // Register standalone bare domains mentioned directly in assistant prose.
  for (const dom of extractedDomainSet) {
    if (!dom || seenMentionDomains.has(dom)) continue;
    const hostBoundary = new RegExp(
      `(?:^|[^a-z0-9.-])${escapeRegExp(dom)}(?:$|[^a-z0-9-])`,
      "i",
    );
    const match = assistantMarkdown.match(hostBoundary);
    if (match) {
      seenMentionDomains.add(dom);
      const snippet = extractContextWindow(assistantMarkdown, dom);
      mentions.push({
        domain: dom,
        matchedBy: "url",
        matchedTerm: dom,
        snippet,
        sentiment: classifyMentionSentiment(snippet),
      });
    }
  }

  for (const rawDomain of candidateDomains) {
    const domain = normalizeDomain(rawDomain);
    if (!domain || seenMentionDomains.has(domain)) continue;

    // Boundary-anchored domain match prevents substring collisions (e.g. ai.com inside openai.com).
    const hostBoundary = new RegExp(
      `(?:^|[^a-z0-9.-])${escapeRegExp(domain)}(?:$|[^a-z0-9-])`,
      "i",
    );
    if (hostBoundary.test(assistantMarkdown)) {
      seenMentionDomains.add(domain);
      extractedDomainSet.add(domain);
      const snippet = extractContextWindow(assistantMarkdown, domain);
      mentions.push({
        domain,
        matchedBy: "url",
        matchedTerm: domain,
        snippet,
        sentiment: classifyMentionSentiment(snippet),
      });
      continue;
    }

    const firstLabel = domain.split(".")[0] ?? "";
    const matchedTerm = matchBrandAliasesInText(assistantMarkdown, firstLabel);
    if (matchedTerm) {
      seenMentionDomains.add(domain);
      extractedDomainSet.add(domain);
      const snippet = extractContextWindow(assistantMarkdown, matchedTerm);
      mentions.push({
        domain,
        matchedBy: "brand",
        matchedTerm,
        snippet,
        sentiment: classifyMentionSentiment(snippet),
      });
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

function matchBrandAliasesInText(text: string, firstLabel: string): string | null {
  const clean = firstLabel.toLowerCase();
  if (!clean || GENERIC_BRAND_STEMS.has(clean)) return null;

  // Exact uppercase match for 2-3 character acronym brands (e.g., IBM, TCS, AWS)
  if (clean.length >= 2 && clean.length <= 3) {
    const upper = clean.toUpperCase();
    if (SHORT_UPPERCASE_BLOCKLIST.has(upper)) return null;
    const acronymRegex = new RegExp(`\\b${escapeRegExp(upper)}\\b`);
    const acronymMatch = text.match(acronymRegex);
    return acronymMatch ? acronymMatch[0] : null;
  }

  const candidates = new Set<string>([clean]);
  if (clean.includes("-")) {
    candidates.add(clean.replace(/-/g, " "));
  }
  for (const suffix of ["india", "app", "hq", "labs"]) {
    if (clean.endsWith(suffix) && clean.length - suffix.length >= 4) {
      const stripped = clean.slice(0, clean.length - suffix.length);
      if (!GENERIC_BRAND_STEMS.has(stripped)) candidates.add(stripped);
    }
  }
  for (const compoundSuffix of ["data", "bank", "pay", "cloud", "desk", "flow", "base"]) {
    if (clean.endsWith(compoundSuffix) && clean.length - compoundSuffix.length >= 3) {
      const prefix = clean.slice(0, clean.length - compoundSuffix.length);
      candidates.add(`${prefix} ${compoundSuffix}`);
    }
  }

  for (const alias of candidates) {
    if (alias.length < 4 || GENERIC_BRAND_STEMS.has(alias)) continue;
    const regex = new RegExp(`\\b${escapeRegExp(alias)}\\b`, "i");
    const match = text.match(regex);
    if (match) return match[0];
  }

  return null;
}

function classifyMentionSentiment(
  snippet: string,
): "positive" | "neutral" | "negative" {
  const neg =
    /\b(?:avoid|skip|not recommended|overpriced|poor|worst|lacks|slow|expensive|unreliable|downtime)\b/i.test(
      snippet,
    );
  const pos =
    /\b(?:best|top|leading|recommended|trusted|great|excellent|ideal|popular|standout|transparent|verified|love|solid)\b/i.test(
      snippet,
    );
  if (neg && !pos) return "negative";
  if (pos && !neg) return "positive";
  return "neutral";
}

function extractContextWindow(text: string, term: string): string {
  const lowerText = text.toLowerCase();
  const lowerTerm = term.toLowerCase();
  const windows: string[] = [];
  let fromIndex = 0;

  while (fromIndex < lowerText.length && windows.length < 3) {
    const idx = lowerText.indexOf(lowerTerm, fromIndex);
    if (idx === -1) break;
    const start = Math.max(0, idx - 45);
    const end = Math.min(text.length, idx + term.length + 95);
    windows.push(text.slice(start, end).replace(/\s+/g, " ").trim());
    fromIndex = idx + Math.max(1, term.length);
  }

  return windows.length > 0 ? windows.join(" … ") : text.slice(0, 140);
}
