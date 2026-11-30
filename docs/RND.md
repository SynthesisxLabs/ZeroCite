# Research & Development (R&D) Technical Dossier: CiteDiff

> **Purpose:** Primary-source technical validation, scoring calibration, API failure-mode analysis, and competitive field synthesis driving CiteDiff's architecture.  
> **Updated:** November 30, 2026

---

## 1. Empirical GEO Research Backing CiteDiff's 6-Signal Model

### 1.1 Foundational Academic Benchmark: Princeton / Georgia Tech / AllenAI (ACM KDD 2024)
In *"GEO: Generative Engine Optimization"* (`arXiv:2311.09735`, Aggarwal et al., evaluated across **10,000 queries** on `GEO-bench`), researchers systematically tested content modifications against generative search engines:
* **Evidence-Dense Edits Win (+30% to +40% Uplift across GEO-bench):**
  * **Cite Sources, Statistics Addition, and Quotation Addition:** Top-performing GEO methods yielded **`~30%–40%`** relative improvement in position-adjusted visibility across `GEO-bench`, with peak visibility uplift reaching **`~41%`** (*Quotation Addition* **`~40.9%`** on `Position-Adjusted Word Count`).
  * **Live Perplexity.ai Validation (`arXiv:2311.09735` Abstract):** Best-performing GEO methods improved over baseline by **`+22%` on `Position-Adjusted Word Count`** and **`+37%` on `Subjective Impression`**.
* **Legacy Keyword Stuffing Fails (`-8% to -10%`):** Classic SEO keyword repetition actually **degraded** AI visibility relative to baseline.

### 1.2 2025–2026 Cross-Engine Citation Divergence
* **Low Cross-Engine Overlap:** Only **11.0%** of ChatGPT-cited domains overlap with Perplexity (*Profound* data via *5WPR AI Citation Index*); *Profound* and *Ahrefs* find **~9%–14%** overlap across Google AI Overviews, ChatGPT, and Perplexity, with up to **89%** of citations platform-exclusive.
* **Organic Rank ≠ AI Citation:** *Ahrefs* documented Google AI Overview citations matching Google's organic Top 10 declining from **76.1% (mid-2025) to ~38% (early 2026)**, while regression modeling by *Josh Blyskal (Profound)* found classic SEO metrics explain only **4%–7%** of AI citation variance (leaving **93%–96%** unexplained).
* **Divergent Retrieval Mechanics:**
  * **Google AI Mode** performs query fan-out (`~5–16` sub-queries per prompt) and leans heavily on community consensus (`Reddit`, `Quora` via `discussion_and_forums`) alongside structured pages.
  * **ChatGPT** skews toward high-authority editorial domains and crisp structured lists/tables, while still surfacing community sources for buyer tradeoffs.

**R&D Takeaway:** One "overall SEO score" is scientifically invalid—CiteDiff MUST evaluate **per-surface attribution** (`Organic` vs `AI Overview` vs `AI Mode` vs `ChatGPT`) AND elevate **Reddit/forum threads (`discussion_and_forums`)** as first-class citation rivals.

---

## 2. Architecture Trade-Off R&D: Deterministic Local Diff vs. `ai_query` / External LLMs

| Option | Scrapingdog Credit Cost | Latency | Determinism & Offline Tests | Decision |
|---|---|---|---|---|
| **A. `/scrape` + `ai_query` / `ai_extract_rules`** | `1 + 10 = 11 cr` per page (`22 cr` for 2 pages) | High (upstream LLM latency) | Non-deterministic; cannot render exact side-by-side passage diff | **Rejected for Core Diff** |
| **B. `/scrape?dynamic=false&formats=markdown` + Local Deterministic Engine** | **`1 cr` per page (`2 cr` total)** | `< 10ms` local scoring | **100% deterministic**, Vitest-testable, returns raw plain-text Markdown (`res.text()`, not JSON) with zero external LLM key | **Selected** |

* **Cost Reduction & `dynamic=false` Override:** Explicitly setting `dynamic=false` prevents `/scrape` from defaulting to headless Chrome (`5 cr`), achieving an **11x lower credit cost** vs AI extractors (`2 cr` vs `22 cr`) and keeping a full audit at **`~32–37` credits**.
* **SPA Fallback Rule:** Because static HTML scraping (`1 cr`) misses client-rendered React/Angular sites, `CiteDiff` checks `markdown.trim().length < 400` and escalates once to `dynamic=true` (`5 cr`) only when needed.

---

## 3. Calibrated 6-Signal Deterministic Scoring Rubric

Designed directly around `arXiv:2311.09735` and chunk-retrieval research:

| Signal | Measurement Rule on Extracted Markdown | Points | Empirical Basis |
|---|---|---|---|
| **1. Direct-Answer Lead** | Opening `180` words contain a declarative definitional/verdict paragraph (`35–80` words) without nav/cookie noise. | `0–1` | Chunk retrieval favors self-contained lead answers. |
| **2. Structured Comparison Table** | Presence of Markdown pipe table (`\|---\|---\|`) or structured spec grid with `>= 3` rows. | `0–1` | Minimal token ambiguity during LLM table parsing. |
| **3. Numerical & Price Density** | Density of explicit numbers, `₹`/`$`/`%` figures, latencies, or SKU metrics (`>= 6` distinct quantitative tokens per 500 words). | `0–1` | Matches *Statistics Addition* (`+30%–40%` uplift in `arXiv:2311.09735`). |
| **4. Freshness & Temporal Markers** | Explicit `2025` / `2026` dates, `"Updated"` timestamps, or recent release/pricing markers. | `0–1` | Recency bias in commercial AI-search RAG filters. |
| **5. PAA Question Alignment** | Markdown `##`/`###` headings match `>= 2` stem/keyword groups from Google's `peopleAlsoAsk[]`. | `0–1` | Aligns passage headings with AI Mode query fan-out sub-questions. |
| **6. Attribution & Schema Readiness** | Presence of source citations / external evidence cues + check for `Product`/`Offer`/`FAQPage` structured signals. | `0–1` | Matches *Cite Sources* (`+30%–40%` uplift in `arXiv:2311.09735`). |

---

## 4. Google Search Central & `schema.org` JSON-LD Patch Validation

Verified directly against `developers.google.com/search/docs/appearance/structured-data`:

1. **JSON-LD Format:** Google explicitly recommends JSON-LD over Microdata/RDFa.
2. **`Product` vs. `Merchant Listing` Required Fields (When Generating Product Patches):**
   * **Product Snippet Minimum:** `name` + at least one of (`offers`, `aggregateRating`, `review`).
   * **Merchant Listing Strict Minimum:** `name`, `image`, and direct `Offer` (NOT `AggregateOffer`) containing `price` (`> 0`), `priceCurrency` (e.g., `"INR"`, `"USD"`), `availability` (`https://schema.org/InStock`), and `url`. Enhanced Merchant Listing rich results also recommend `shippingDetails` (`OfferShippingDetails`) and `hasMerchantReturnPolicy` (`MerchantReturnPolicy`).
   * **Nesting Rule for `AggregateRating`:** Requires `ratingValue` + (`ratingCount` or `reviewCount`). When nested inside `Product`, **omit `itemReviewed`** to avoid validation errors.
3. **`FAQPage` Policy Nuance:** Google deprecated `FAQPage` rich snippets for most standard commercial SERPs, **however** valid `FAQPage` (`mainEntity[]` → `Question` → `acceptedAnswer.Answer`) remains clean machine-readable Q&A structure for LLM crawlers. CiteDiff explicitly labels `FAQPage` patches as **"LLM / GEO Machine-Readability Markup (not Google SERP Rich Snippets)"** for total honesty.

---

## 5. Scrapingdog Operational Mechanics & Failure Modes

Verified against `https://www.scrapingdog.com/documentation/`:

### 5.1 Upstream Timeout & HTTP Error Handling Matrix
| Status | Meaning (Verified Docs) | CiteDiff Client Behavior |
|---|---|---|
| `200` | Success — data returned | Persist in SQLite `cache_entries`; log credits in `credit_audit_log`. |
| `202` | Accepted & queued for processing | Poll/retry cleanly with bounded backoff; do not cache incomplete body. |
| `400` | Bad request / invalid params | Fail fast for that surface; log exact endpoint & sanitized params (never log `api_key`). |
| `401` | Invalid or missing API key | Surface actionable banner (`Check SCRAPINGDOG_API_KEY in .env.local`). |
| `403` | Plan excludes this API | Surface surface-level badge (`Plan Upgrade Required`) without crashing audit. |
| `404` / `410` | Resource missing / target returned no content | Mark surface `NO_CONTENT`; never cache (`0` credits charged by Scrapingdog). |
| `429` | Concurrency / rate limit exceeded | Exponential backoff (`800ms -> 1600ms -> 3200ms` + jitter) under semaphore (`max 3`). |
| `> 55s` | Approaching Scrapingdog `60s` timeout | `AbortController` cancels cleanly at `55s`; partial surfaces still render. |

### 5.2 Confirmed Schema Quirks (Verified Against Live Docs)
1. **`/google`:** Normalize **both** `peopleAlsoAsk` (`snippet`, `link`) and `people_also_ask` (`answers`, `rank`, `id`) since Scrapingdog docs/responses surface both shapes (typically requires `advance_search=true`). Use `discussion_and_forums` (**singular** — vs plural `discussions_and_forums` on `/google_immersive_product`), `organic_results` (fallback `organic_data`), and `ai_overview.scrapingdog_link` (**strict 2-minute TTL**). Country code supports `in` (`google.co.in`), `us` (`google.com`), and `uk`/`gb` (`google.co.uk`).
2. **`/google/ai_mode`:** Returns `text_blocks`, `references`, `shopping_results`, `inline_images`, `inline_videos` (no `reconstructed_markdown` or `follow_up_questions`).
3. **`/chatgpt`:** Accepts `prompt` plus optional `country` and `web_search`; returns `conversation[]` (`role`, `message` / `response[]` blocks) with **no top-level `citations`, `sources`, `links`, or `markdown` keys**—domain/brand parsing must inspect text & list blocks inside `conversation[].response`.
4. **`/scrape` (`dynamic=false&formats=markdown`):** Returns **raw Markdown text (`res.text()`)**, not a JSON wrapper; must explicitly pass `dynamic=false` (`1 cr`) to avoid `5 cr` default JS rendering unless fallback `< 400` chars triggers one `dynamic=true` retry.
5. **`/account` Security & Field Math:** Scrapingdog `/account` returns `requestLimit`, `requestUsed`, `threadCount`, `concurrency_limit`, `validity`, `pack` **AND also echoes `"apiKey"`, `"email"`, `"username"`**—and has NO `remainingCredits` field. Server routes MUST compute `remainingCredits = requestLimit - requestUsed` and strictly strip `apiKey`, `email`, and `username` before responding to the client.
6. **Native SQLite on Next.js (`Node v22.22.2` + Xcode CLT verified):** Declare `serverExternalPackages: ['better-sqlite3']` in `next.config.ts` so Turbopack/Webpack does not bundle C++ bindings; built-in `node:sqlite` (`DatabaseSync`, unflagged since `Node v22.13.0`, emitting only an `ExperimentalWarning`) remains available as a zero-compile fallback.

---

## 6. Competitive Hackathon Field Insights (`75` Normalized Teams / `163` Registrants)

Analysis of the event registration sheet (`Nov 29, 2026`) confirmed:
* **`L0QIX` (`CiteDiff`) holds 100% exclusive GEO AI-search debugging whitespace** across all `75` teams.
* **28 teams (`37.3%`)** pitched off-track/non-scraping apps; **17 teams (`22.7%`)** crowded into generic "market/trend/competitor radar" wrappers; only **8 teams (`10.7%`)** explicitly referenced Scrapingdog.
* **Three targeted prototype upgrades derived directly from the strongest adjacent entrants:**
  1. **Product Visibility Strip** (neutralizes `Synaptic`'s `Cherry` AI-shopping thesis using `ai_mode.shopping_results` + `inline_shopping`).
  2. **Rival Citation Battle (`Domain A vs Domain B`)** (neutralizes `Web Nova`'s adversarial framing).
  3. **Deterministic Before (`X/6`) → After (`6/6`) Flip Simulator** (beats `Trikarya`'s synthetic agent roleplay with hard Markdown evidence).

---

## References
1. Aggarwal, P. et al. *"GEO: Generative Engine Optimization."* ACM KDD 2024 (`https://arxiv.org/abs/2311.09735`).
2. Google Search Central — *Structured Data Guidelines (`Product`, `Offer`, `AggregateRating`, `FAQPage`)* (`https://developers.google.com/search/docs/appearance/structured-data`).
3. Scrapingdog Documentation — *Getting Started, Error Codes, `/google`, `/google/ai_overview`, `/google/ai_mode`, `/chatgpt`, `/scrape`, `/account`* (`https://www.scrapingdog.com/documentation/`).
4. Industry GEO Benchmarks (2025–2026) — *Profound* / *Josh Blyskal* (`4%–7%` variance & `11.0%` overlap), *Ahrefs* (`76.1%` -> `38%` Top-10 AIO overlap), *5WPR AI Citation Index*, *Peec AI*, *Otterly.ai*, *AthenaHQ*.
