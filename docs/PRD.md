# Product Requirements Document (PRD): CiteDiff

> **Product:** CiteDiff — Open-Source GEO Citation Debugger & AI-Search Attribution Workbench  
> **Organization / Repo:** `SynthesisxLabs/CiteDiff` (MIT License)  
> **Event / Track:** Build With Web Data Hackathon · Track 3: Search & Market Insights  
> **Date:** November 30, 2026 · **Status:** Locked Pre-Build Spec (Zero Code)

---

## 1. Problem Statement & Market Opportunity

### The Problem
Organic Google ranking no longer guarantees AI search visibility. Across Google AI Overviews, Google AI Mode, and ChatGPT, websites ranking **#1–#3 organically** routinely receive **zero clickable citations**, while lower-ranked comparison pages or community threads (`Reddit`, `Quora`) capture the AI recommendation.

* **Cross-Engine Citation Fragmentation:** Industry studies (*Profound*, *Ahrefs*, *BrightEdge*, *5WPR AI Citation Index*) show only **11.0%** of ChatGPT-cited domains overlap with Perplexity (with **~9%–14%** cross-engine overlap and up to **89%** platform-exclusive citations).
* **Collapse of Organic-to-AIO Alignment:** *Ahrefs* measured Google AI Overview citations matching Google's organic Top 10 dropping from **76.1% (mid-2025) to ~38% (early 2026)**, while classic SEO signals explain only **4%–7%** of AI citation variance (*Josh Blyskal / Profound* — leaving **93%–96%** unexplained).
* **The "Measurement vs. Execution" Market Gap:** Commercial GEO tools either lock teams behind custom enterprise sales walls (*Profound* retired its `$399/$499` self-serve brand plans) or charge **$29–$495/mo** (*Otterly.ai* `$29–$489/mo`, *Peec AI* `$95–$495/mo`, *AthenaHQ* `$0` free trial / `$295/mo` Starter) merely to report vanity mention counts—without showing **which passage-level DOM deficit caused AI to skip your URL** or generating a concrete fix, while gating multi-region localization (e.g., India `country=in`) behind higher tiers.

### CiteDiff's Value Proposition
For **~32–37 Scrapingdog credits per full audit** (`< ₹0.60/audit` on Scrapingdog's `$40` / `200K`-credit Lite plan), CiteDiff turns live multi-engine SERP & AI search data into an actionable **diagnostic + patch engine**: showing *who* got cited across 4 discovery surfaces, *why* your #1 organic URL lost, and the **exact Markdown + Schema.org JSON-LD patch** to close the gap.

---

## 2. Target User Personas

| Persona | Core Pain | Primary Workflow in CiteDiff |
|---|---|---|
| **P1 · SaaS / Growth & Content Lead** | Ranks Top 3 on Google for high-intent terms (`"best payment gateway for Indian startups"`) yet invisible in ChatGPT & AI Mode. | Runs 4-Surface Divergence Matrix → inspects `Organic #1` vs `AI Winner` Markdown diff → copies structural patch + `FAQPage` JSON-LD. |
| **P2 · E-Commerce Brand / Indian Seller** | AI shopping answers surface marketplace aggregators or competitors while omitting their official storefront/product specs. | Runs commercial query → inspects `ai_mode.shopping_results` + `inline_shopping` → generates spec table + compliant `Product` / `Offer` / `AggregateRating` JSON-LD. |
| **P3 · Competitive Intelligence Strategist** | Needs hard proof of where a rival steals AI recommendations across Google & ChatGPT. | Enters `Target Domain` vs `Competitor Domain` in Rival Battle Mode → exports Markdown audit dossier. |

---

## 3. Functional Requirements

### `FR-1` · Query Control Bar & Execution Modes (`P0`)
* **Inputs:**
  * `query` (required, string)
  * `targetDomain` (optional, apex normalized e.g. `razorpay.com`)
  * `competitorDomain` (optional, apex normalized e.g. `cashfree.com`)
  * `country` (`in` default / `us` / `uk`, mapped to `google.co.in` / `google.com` / `google.co.uk`) + `language` (`en`)
  * Execution mode toggle: **`Cached Demo`** (zero-credit offline/SQLite mode) vs **`Live Run`** (real Scrapingdog API execution).
* **Curated Stage Presets (1-Click):**
  1. `"best payment gateway for Indian startups"` (`razorpay.com` vs `cashfree.com`)
  2. `"best whey protein under 3000 in India"` *(Product / AI-Shopping showcase)*
  3. `"best web scraping API for AI agents"` (`scrapingdog.com` vs `brightdata.com`)
* **Acceptance Criteria:** Submitting any preset in `Cached Demo` returns full hydrated dashboard state in `< 300ms` offline; `Live Run` executes server-side without exposing secrets.

### `FR-2` · 4-Surface Collector & Immediate TTL Handling (`P0`)
* Backend `/api/audit` dispatches bounded parallel Scrapingdog requests (max concurrency `3`):
  1. `GET /google` (`advance_search=true`, `country`, `domain=google.co.in` when `country=in`)
  2. `GET /google/ai_overview` — **triggered immediately** in the same request turn if `/google` returns `ai_overview.scrapingdog_link` (strict `2-minute` expiration).
  3. `GET /google/ai_mode` (`query`, `country`, `language`)
  4. `GET /chatgpt` (`prompt=query`, optional `country`, `web_search=true`)
* **Acceptance Criteria:** Partial failures (e.g., a query lacking an AI Overview or a single upstream `410`/`5xx`) degrade gracefully with per-surface status badges (`OK`, `NOT_PRESENT`, `ERROR`) instead of failing the audit.

### `FR-3` · 4-Surface Divergence Matrix & Paradox Detector (`P0`)
* Cross-tabulate all extracted domains across:
  * Google Organic Rank (`#1–#10`)
  * Google AI Overview (`Cited?` + reference index)
  * Google AI Mode (`Cited?` + reference index)
  * ChatGPT (`Mentioned/Recommended?` parsed from `conversation[].response`)
* Compute **Cross-Engine Citation Overlap %** and automatically surface the **Top Paradox Domain** (highest organic rank with lowest/zero AI citations).
* **Acceptance Criteria:** Matrix highlights Paradox targets in amber/red and AI-winning underdogs (ranked `#5+` organically yet AI-cited) in emerald.

### `FR-4` · Community Consensus Hijacker & PAA Gap Panel (`P0`)
* Parse singular `discussion_and_forums[]` (`link`, `source`, `extensions`) from `/google` to highlight Reddit/Quora threads winning SERP/AI visibility.
* Parse `peopleAlsoAsk[]` with fallback `people_also_ask[]` (`question`, `snippet` / `answers`, `link`) to list unaddressed buyer questions.
* **Acceptance Criteria:** Displays clickable forum source badges (`Reddit`, `Quora`) and surfaces uncovered `peopleAlsoAsk` questions directly into the patch generator.

### `FR-5` · Rival Battle & Product Visibility Modes (`P1`)
* **Rival Battle Scorecard:** When `competitorDomain` is present, displays side-by-side wins/losses across all 4 surfaces (`Target` vs `Rival` + exact steals).
* **Product / Seller AI Visibility Strip:** Whenever `/google/ai_mode` returns `shopping_results[]` or `/google` returns `inline_shopping[]`, extracts surfaced merchants, prices, ratings, and missing `Product` / `Offer` attributes.
* **Acceptance Criteria:** Zero additional Scrapingdog credits consumed for Product Mode on top of `/google` + `/google/ai_mode`.

### `FR-6` · On-Demand 2-URL Markdown Scraper & 6-Signal Passage Diff (`P0`)
* Select up to **2 URLs only** (`~2 cr`):
  1. **Target / Organic-#1 (AI-Skipped) URL**
  2. **AI-Cited Winner URL**
* Fetch clean Markdown (`res.text()`, not JSON) via `GET /scrape?dynamic=false&formats=markdown` (`1 cr` each), escalating once to `dynamic=true` (`5 cr`) only if returned Markdown `< 400` chars.
* Score both pages deterministically (`0–6`) across:
  1. Direct-Answer Lead (`35–80` words in opening `180` words)
  2. Structured Comparison Table (`|---|---|` or `<table>`)
  3. Numerical & Price Entity Density
  4. Freshness & Temporal Markers (`2025`/`2026`)
  5. `peopleAlsoAsk` Heading Alignment
  6. Attribution & Schema Readiness
* **Acceptance Criteria:** Runs deterministically in `< 50ms` with zero external LLM key required.

### `FR-7` · Before/After Flip Simulator & 1-Click Patch Export (`P0`)
* Interactive toggle previewing **Before (`X/6`) → After (`6/6`)** structural score upon applying generated fixes.
* Generates **1-Click Copyable Patch**:
  * Missing Markdown summary lead + comparison table scaffold + PAA Q&A block
  * Valid JSON-LD (`Product` with `name`, `image`, `Offer` [`price`, `priceCurrency`, `availability`, `url`], optional nested `AggregateRating` omitting `itemReviewed`, plus Merchant Listing advisory fields `shippingDetails` / `hasMerchantReturnPolicy`, OR `FAQPage` `mainEntity` markup explicitly labeled for LLM machine-readability).
* **Export Audit Report:** Downloads a single `.md` audit report summarizing matrix scores, paradoxes, and patches.

### `FR-8` · Live Credit Telemetry HUD & API Inspector Drawer (`P0`)
* Top navbar displays live `/account` status (`remainingCredits = requestLimit - requestUsed`, `requestLimit`, `requestUsed`, `threadCount`, `concurrency_limit`, `15s` in-memory cache). Server MUST strip `apiKey`, `email`, and `username` from Scrapingdog's raw `/account` payload before responding.
* Collapsible **API Inspector Drawer** shows every Scrapingdog call for the session (`endpoint`, `cache_hit`, `estimated_credits`, `latency_ms`, `status`), backed by SQLite `credit_audit_log`.

---

## 4. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Security** | `SCRAPINGDOG_API_KEY` read strictly server-side; zero keys in client bundles, logs, or `data/demo-snapshots.json`. |
| **Reliability** | SQLite SHA-256 caching on HTTP `200` only; HTTP `429` exponential backoff; `55s` fetch abort timeout (`< 60s` upstream cutoff); offline `Cached Demo` guarantees zero stage Wi-Fi failures. |
| **Performance** | `Cached Demo` `< 300ms`; `Live Run` parallelized to `< 18s` typical wall-clock when AI Overview + 2 scrapes resolve cleanly. |
| **Testability** | 100% deterministic unit tests (`Vitest`) covering parsers, domain normalization, 6-signal scoring, and JSON-LD generation without hitting live network. |

---

## 5. Strict Scope Boundaries (24-Hour Build Guardrails)
* **In Scope:** Single-workspace local Next.js + SQLite workbench, 4-surface live + cached auditing, rival battle, product shopping strip, 2-URL Markdown diff, patch & report export.
* **Out of Scope:** User auth/login, Stripe billing, multi-page site-wide crawling (`>2` URLs/audit), `LinkedIn Person Profile` (`50–100 cr`) calls, mandatory paid external LLM API keys.
