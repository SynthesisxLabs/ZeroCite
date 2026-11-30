# CiteDiff Architecture & Verified Scrapingdog Contracts

## 1. Core Engineering Invariants
1. **Strict Server-Only Key Isolation:** `SCRAPINGDOG_API_KEY` is read exclusively inside server-side modules (`src/lib/scrapingdog/`) via `process.env.SCRAPINGDOG_API_KEY`. Zero client exposure, zero `NEXT_PUBLIC_*` env vars, zero keys in committed snapshot JSONs.
2. **Credit Protection (SQLite SHA-256 Cache):** Every Scrapingdog call computes `sha256(endpoint + sortedQueryParams)`. Successful `200` responses persist in SQLite `cache_entries`; `4xx/5xx` responses are **never cached** (Scrapingdog never charges failed requests).
3. **Concurrency Semaphore & Backoff:** Caps outbound concurrency safely below `concurrency_limit` (default max `3` parallel calls), retries HTTP `429` with exponential backoff + jitter, and enforces a `55s` abort timeout (under Scrapingdog's `60s` server timeout).
4. **Immediate `ai_overview` TTL Resolution:** When `/google` returns `ai_overview.scrapingdog_link`, the orchestrator calls `GET /google/ai_overview` synchronously in the same pipeline execution—before Google's **2-minute** fallback link expires.
5. **Next.js Server Native SQLite Rule:** `better-sqlite3` (or built-in `node:sqlite` on Node `>=22.22`) runs exclusively on Node server runtimes with `serverExternalPackages: ['better-sqlite3']` configured in `next.config.ts`.

---

## 2. Verified Scrapingdog JSON Response Contracts

Parsers in `src/lib/parsers.ts` MUST handle exact Scrapingdog keys (validated against `https://www.scrapingdog.com/documentation/`):

### 1. Google Search API (`GET https://api.scrapingdog.com/google`) — `5 cr` (`10 cr` with `advance_search=true`)
* `organic_results[]` *(fallback `organic_data`)*: `{ title, link, displayed_link, snippet, rank }` (fallback `position`).
* `discussion_and_forums[]` *(singular key name!)*: `{ link, source, extensions }` — captures Reddit/Quora threads stealing AI citations.
* `peopleAlsoAsk[]` *(fallback `people_also_ask[]`)*: `{ question, snippet?, answers?, title?, link?, rank? }`.
* `inline_shopping[]`: `{ title, price, extracted_price, source, link, rating, reviews }`.
* `ai_overview`: direct `{ text_blocks, references }` OR async `{ url, scrapingdog_link }` -> immediately call `GET https://api.scrapingdog.com/google/ai_overview` (`5 cr`) to retrieve `text_blocks` + `references` (`{ title, link, snippet, source, thumbnail, favicon, index }`).

### 2. Google AI Mode API (`GET/POST https://api.scrapingdog.com/google/ai_mode`) — `10 cr`
* `text_blocks[]`: `{ type: "paragraph" | "heading" | "list", snippet, items? }`.
* `references[]`: `{ title, link, snippet, source, thumbnail, favicon, index }` (includes hidden reference extraction).
* `shopping_results[]`: present on commercial/product prompts (powers **Product Visibility Mode** at zero extra credit cost).
* `inline_images[]`, `inline_videos[]`.
* *Negative guard:* Do **not** depend on `reconstructed_markdown`, top-level `markdown`, or `follow_up_questions` (absent from Scrapingdog's own AI Mode schema).

### 3. ChatGPT Scraper API (`GET https://api.scrapingdog.com/chatgpt`) — `10 cr`
* Parameters: `prompt` (required), plus optional `country` and `web_search`.
* `conversation[]`: `{ role: "user" | "assistant", message?, response?: [{ type, text?, items? }] }`.
* *Negative guard:* Scrapingdog's `/chatgpt` schema has **no top-level `citations`, `sources`, `links`, or `markdown` keys**. Extract recommended brands, domains, and URLs cleanly by scanning `conversation[].response` text and list blocks (or opt into `html=true` only if needed).

### 4. General Scrape (`GET https://api.scrapingdog.com/scrape`) — `1 cr` default
* Always call with `dynamic=false&formats=markdown` (`1 cr`) — response body is **raw Markdown plain text (`await res.text()`)**, not JSON. Explicitly passing `dynamic=false` prevents headless-Chrome `5 cr` default billing.
* Escalate once to `dynamic=true` (`5 cr`) ONLY if returned Markdown length `< 400` characters or exhibits empty SPA shell indicators.
* Run only on top **Organic #1 (AI-Skipped)** URL and top **AI-Cited Winner** URL (`~2 cr` total).

### 5. Account Telemetry (`GET https://api.scrapingdog.com/account`) — `0 cr`
* Cached `15s` in memory; computes `remainingCredits = requestLimit - requestUsed` and exposes ONLY whitelisted HUD metrics (`remainingCredits`, `requestLimit`, `requestUsed`, `threadCount`, `concurrency_limit`, `pack`, `validity`).
* **Security guard:** Upstream `/account` JSON includes **`apiKey`**, **`email`**, and **`username`**—NEVER forward raw upstream JSON to `/api/account` or client components.

---

## 3. GEO Engine Specification (`src/lib/geo/`)

### A. 4-Surface Divergence, Rival Battle & Product Mode
* Normalize URLs to apex domain (`hostname.replace(/^www\./, "")`).
* Cross-tabulate every discovered domain across:
  1. Google Organic Rank (`#1–#10`)
  2. Google AI Overview Cited? (`Yes/No` + reference index)
  3. Google AI Mode Cited? (`Yes/No` + reference index)
  4. ChatGPT Mentioned? (`Yes/No` + extracted brand/domain match)
* Surface **Paradox Target** (highest organic rank with lowest AI visibility), **Rival Steals** (`competitorDomain` vs `targetDomain`), **Community Hijackers** (`discussion_and_forums`), and **AI Shopping Sellers** (`ai_mode.shopping_results` + `inline_shopping`).

### B. Deterministic 6-Signal Passage Diff
1. **Direct-Answer Lead (`0–1`):** `35–80` word definitional summary within first `180` words.
2. **Comparison Table Presence (`0–1`):** Markdown pipe tables (`|---|---|`) or structured `<table>` spec blocks.
3. **Numerical & Price Density (`0–1`):** Concrete figures, ₹/`$` prices, percentages, or benchmarks per 500 words.
4. **Freshness & Temporal Signals (`0–1`):** Explicit `2025`/`2026` dates, changelogs, or version tags.
5. **PAA Question Coverage (`0–1`):** Headings aligned with `peopleAlsoAsk[].question` tokens.
6. **Attribution & Schema Readiness (`0–1`):** Outbound source cues + `FAQPage` / `Product` / `Offer` JSON-LD readiness.

Outputs **Before (`X/6`) → After (`6/6`) Simulator** + **1-Click Copyable Markdown & JSON-LD Patch**.
