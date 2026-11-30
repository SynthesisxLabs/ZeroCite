import { callScrapingdog } from "./client";
import type {
  GoogleImageResultItem,
  GoogleVideoResultItem,
  ScrapingdogCallResult,
  StudioScrapePayload,
} from "./types";

function asRecord(val: unknown): Record<string, unknown> | null {
  return typeof val === "object" && val !== null && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function pickString(
  obj: Record<string, unknown>,
  keys: string[],
): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return "";
}

function pickNumber(
  obj: Record<string, unknown>,
  keys: string[],
): number | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string") {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return undefined;
}

/**
 * Parses Scrapingdog /google_images response items cleanly.
 */
export function parseGoogleImagesResponse(raw: unknown): GoogleImageResultItem[] {
  const root = asRecord(raw);
  if (!root) return [];
  const rawList = Array.isArray(root.images_results) ? root.images_results : [];

  return rawList.flatMap((entry, idx) => {
    const item = asRecord(entry);
    if (!item) return [];
    const image = pickString(item, ["image", "thumbnail", "original"]);
    const link = pickString(item, ["link", "original", "image"]);
    if (!image && !link) return [];

    return [
      {
        title: pickString(item, ["title"]) || "Untitled Image",
        image: image || link,
        source: pickString(item, ["source"]),
        original: pickString(item, ["original", "image"]) || image,
        link: link || image,
        originalHeight: pickNumber(item, ["original_height"]),
        originalWidth: pickNumber(item, ["original_width"]),
        originalSize: pickString(item, ["original_size"]) || undefined,
        knowMoreLink: pickString(item, ["know_more_link"]) || undefined,
        rank: pickNumber(item, ["rank", "position"]) ?? idx + 1,
        isProduct:
          typeof item.is_product === "boolean" ? item.is_product : undefined,
        isLicensable:
          typeof item.is_licensable === "boolean"
            ? item.is_licensable
            : undefined,
        isVideo: typeof item.is_video === "boolean" ? item.is_video : undefined,
      },
    ];
  });
}

/**
 * Parses Scrapingdog /google_videos response items cleanly.
 */
export function parseGoogleVideosResponse(raw: unknown): GoogleVideoResultItem[] {
  const root = asRecord(raw);
  if (!root) return [];

  const candidates = [
    root.video_results,
    root.videos_results,
    root.results,
  ].find((v) => Array.isArray(v));

  if (!Array.isArray(candidates)) return [];

  return candidates.flatMap((entry) => {
    const item = asRecord(entry);
    if (!item) return [];
    const link = pickString(item, ["link", "url"]);
    const title = pickString(item, ["title"]);
    if (!link && !title) return [];

    return [
      {
        title: title || link,
        link,
        thumbnail: pickString(item, ["thumbnail", "image"]) || undefined,
        duration: pickString(item, ["duration", "length"]) || undefined,
      },
    ];
  });
}

/**
 * Fetches Google Images on demand (10 credits/call, Supabase cached).
 */
export async function fetchStudioGoogleImages(params: {
  query: string;
  country?: string;
  bypassCache?: boolean;
}): Promise<ScrapingdogCallResult<GoogleImageResultItem[]>> {
  const res = await callScrapingdog<Record<string, unknown>>({
    endpoint: "/google_images",
    params: {
      query: params.query,
      country: params.country ?? "in",
    },
    bypassCache: params.bypassCache,
  });

  if (!res.ok) {
    return {
      ...res,
      data: null,
    };
  }

  return {
    ...res,
    data: parseGoogleImagesResponse(res.data),
  };
}

/**
 * Fetches Google Videos on demand (5 credits/call, Supabase cached).
 */
export async function fetchStudioGoogleVideos(params: {
  query: string;
  country?: string;
  bypassCache?: boolean;
}): Promise<ScrapingdogCallResult<GoogleVideoResultItem[]>> {
  const res = await callScrapingdog<Record<string, unknown>>({
    endpoint: "/google_videos",
    params: {
      query: params.query,
      country: params.country ?? "in",
    },
    bypassCache: params.bypassCache,
  });

  if (!res.ok) {
    return {
      ...res,
      data: null,
    };
  }

  return {
    ...res,
    data: parseGoogleVideosResponse(res.data),
  };
}

/**
 * Fetches Scrapingdog multi-format /scrape (html, markdown, links, images, summary) as JSON.
 */
export async function fetchStudioMultiFormatScrape(params: {
  url: string;
  dynamic?: boolean;
  bypassCache?: boolean;
}): Promise<ScrapingdogCallResult<StudioScrapePayload>> {
  const res = await callScrapingdog<Record<string, unknown>>({
    endpoint: "/scrape",
    params: {
      url: params.url,
      dynamic: params.dynamic ? "true" : "false",
      formats: "html,markdown,links,images,summary",
    },
    bypassCache: params.bypassCache,
    expectText: false,
  });

  if (!res.ok) {
    return {
      ...res,
      data: null,
    };
  }

  const obj = asRecord(res.data) ?? {};
  const toStringArray = (val: unknown): string[] =>
    Array.isArray(val)
      ? val
          .map((item) => {
            if (typeof item === "string") return item;
            const rec = asRecord(item);
            return rec ? pickString(rec, ["href", "url", "src", "link"]) : "";
          })
          .filter(Boolean)
      : [];

  return {
    ...res,
    data: {
      url: params.url,
      html: pickString(obj, ["html"]),
      markdown: pickString(obj, ["markdown"]) || res.rawText || "",
      links: toStringArray(obj.links),
      images: toStringArray(obj.images),
      summary: pickString(obj, ["summary"]),
      rawJson: obj,
    },
  };
}
