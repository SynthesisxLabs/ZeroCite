# AGENTS.md — AI Engineering Contract for `SynthesisxLabs/CiteDiff`

Read this contract before creating or editing any file in this repository.

## 1. Security & Secret Hygiene
* Read `SCRAPINGDOG_API_KEY` strictly on the server via `process.env.SCRAPINGDOG_API_KEY`.
* NEVER import or reference `SCRAPINGDOG_API_KEY` inside Client Components (`"use client"`), `NEXT_PUBLIC_*` variables, logs, error payloads, or `data/demo-snapshots.json`.
* Verify `.gitignore` excludes `.env.local`, `.env*.local`, and `data/*.sqlite*`.

## 2. Scrapingdog Credit & Reliability Rules
* ALL outbound Scrapingdog calls MUST go through `src/lib/scrapingdog/` (never scatter raw `fetch("https://api.scrapingdog.com/...")` across components or routes).
* Always default `/scrape` to `dynamic=false&formats=markdown` (`1 credit`); escalate once to `dynamic=true` (`5 credits`) ONLY if returned Markdown length `< 400` chars.
* NEVER call `https://api.scrapingdog.com/profile/` with `type=profile` (`50–100 credits/call`).
* If `/google` returns `ai_overview.scrapingdog_link`, call `GET /google/ai_overview` immediately in the same request lifecycle (**strict 2-minute expiration**).
* Cache HTTP `200` responses in SQLite by SHA-256 `(endpoint + sorted params)`. NEVER cache HTTP `4xx/5xx` responses (`400`, `401`, `403`, `404`, `410`, `429`) or incomplete `202` queued responses (Scrapingdog does not charge failed calls).
* Cap concurrent requests (max `3`) with exponential backoff on HTTP `429` and a `55s` timeout (below Scrapingdog's `60s` server limit).
* Follow verified specs in `docs/PRD.md` and `docs/RND.md` (including `Product`/`Offer`/`AggregateRating` JSON-LD nesting rules—omit `itemReviewed` when nested—and `FAQPage` labeling).

## 3. Exact Verified Scrapingdog JSON & Text Contracts (Do Not Hallucinate)
* **`GET /google`** (`advance_search=true` recommended):
  * Use `organic_results` (fallback `organic_data`), **`discussion_and_forums`** (singular!), **`peopleAlsoAsk` with fallback `people_also_ask`** (normalize `snippet ?? answers` — NOT `relatedQuestions`), `inline_shopping`, `ai_overview`.
* **`GET /google/ai_mode`**:
  * Use `text_blocks`, `references`, `shopping_results`, `inline_images`, `inline_videos`.
  * Do NOT expect `reconstructed_markdown`, top-level `markdown`, or `follow_up_questions`.
* **`GET /chatgpt`**:
  * Accepts `prompt` (plus optional `country`, `web_search`). Returns `conversation[]` (`role`, `message` / `response[]` blocks).
  * Do NOT expect top-level `citations`, `sources`, `links`, or `markdown`.
* **`GET /scrape?dynamic=false&formats=markdown`**:
  * Returns raw Markdown text (`await res.text()`), NOT JSON. Always force `dynamic=false` on the initial request.
* **`GET /account`**:
  * Raw upstream JSON includes **`apiKey`**, **`email`**, and **`username`**, and omits `remainingCredits`. ALWAYS compute `remainingCredits = requestLimit - requestUsed` on the server and whitelist only safe numeric/plan fields before returning to any route/UI.

## 4. Runtime & Verification Gate
* Keep `better-sqlite3` strictly on Node server routes and ensure `next.config.ts` declares `serverExternalPackages: ['better-sqlite3']`.
* Before finishing any milestone in `PLAN.md`, run:
  ```bash
  npx tsc --noEmit && npx vitest run && npm run build
  ```
