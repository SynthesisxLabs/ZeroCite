# Product Requirements Document (PRD): CiteDiff

> **Product:** CiteDiff — Open-Source GEO Citation Debugger & AI-Search Attribution Workbench  
> **Organization / Repo:** `SynthesisxLabs/CiteDiff` (MIT License)  
> **Event / Track:** Build With Web Data Hackathon · Track 3: Search & Market Insights  
> **Date:** November 30, 2026 · **Status:** V1 Cloud SaaS Expansion (Post-Hackathon)

---

## 1. Problem Statement & Market Opportunity

### The Problem
Organic Google ranking no longer guarantees AI search visibility. Across Google AI Overviews, Google AI Mode, and ChatGPT, websites ranking **#1–#3 organically** routinely receive **zero clickable citations**, while lower-ranked comparison pages or community threads (`Reddit`, `Quora`) capture the AI recommendation.

* **Cross-Engine Citation Fragmentation:** Industry studies (*Profound*, *Ahrefs*, *BrightEdge*, *5WPR AI Citation Index*) show only **11.0%** of ChatGPT-cited domains overlap with Perplexity (with **~9%–14%** cross-engine overlap and up to **89%** platform-exclusive citations).
* **Collapse of Organic-to-AIO Alignment:** *Ahrefs* measured Google AI Overview citations matching Google's organic Top 10 dropping from **76.1% (mid-2025) to ~38% (early 2026)**, while classic SEO signals explain only **4%–7%** of AI citation variance (*Josh Blyskal / Profound* — leaving **93%–96%** unexplained).
* **The "Measurement vs. Execution" Market Gap:** Commercial GEO tools either lock teams behind custom enterprise sales walls (*Profound* retired its `$399/$499` self-serve brand plans) or charge **$29–$495/mo** (*Otterly.ai* `$29–$489/mo`, *Peec AI* `$95–$495/mo`, *AthenaHQ* `$0` free trial / `$295/mo` Starter) merely to report vanity mention counts—without showing **which passage-level DOM deficit caused AI to skip your URL** or generating a concrete fix, while gating multi-region localization (e.g., India `country=in`) behind higher tiers.
* **The Scale of the Problem:** Google AI Overviews reaches ~**2B monthly active users**, Google AI Mode >**1B MAU**, and ChatGPT >**900M weekly active users**. AI-generated summaries reduce organic CTR by **45%–60%** (*Ahrefs / Pew Research, 2025–2026*). Yet **92% of enterprise marketers plan AI search optimization** vs only **40.6% actively executing** (*ConvertMate / eMarketer*) — this gap is the opportunity.

### CiteDiff's Value Proposition
For **~32–37 Scrapingdog credits per full audit** (`< ₹0.60/audit` on Scrapingdog's `$40` / `200K`-credit Lite plan), CiteDiff turns live multi-engine SERP & AI search data into an actionable **diagnostic + patch engine**: showing *who* got cited across 4 discovery surfaces, *why* your #1 organic URL lost, and the **exact Markdown + Schema.org JSON-LD patch** to close the gap.

### Market Size (GEO Software, 2025–2032)
| Metric | Value |
|---|---|
| Global GEO Software Market (2026) | **$1.08B – $2.70B** |
| Projected Market Size (2030–2032) | **$17.1B – $33.7B** |
| CAGR | **13.6% – 50%+** |
| AI Visibility Monitoring Share | **~35%** of GEO segment |
| Cloud Deployment Share | **~67%** of deployments |

---

## 2. Target User Personas

| Persona | Core Pain | Why They Need CiteDiff | Willingness to Pay |
|---|---|---|---|
| **P1 · SaaS / Growth & Content Lead** | Ranks Top 3 on Google for high-intent terms (`"best payment gateway for Indian startups"`) yet invisible in ChatGPT & AI Mode. | Runs 4-Surface Divergence Matrix → inspects `Organic #1` vs `AI Winner` Markdown diff → copies structural patch + `FAQPage` JSON-LD. | **₹1,999–₹7,999/mo** (Pro/Agency) |
| **P2 · E-Commerce Brand / Indian D2C Seller** | AI shopping answers surface marketplace aggregators or competitors while omitting their official storefront/product specs. | Runs commercial query → inspects `ai_mode.shopping_results` + `inline_shopping` → generates spec table + compliant `Product` / `Offer` / `AggregateRating` JSON-LD. | **₹999–₹2,999/mo** (Pro) |
| **P3 · SEO / GEO Agency** | Needs to prove AI-search ROI to multiple clients with repeatable, exportable audit reports in PDF + JSON format. | Multi-client batch audits → PDF/JSON export per client → agent-ready prompt bundles for Cursor/Claude Code handoff. | **₹7,999+/mo** (Agency) |
| **P4 · Competitive Intelligence Strategist** | Needs hard proof of where a rival steals AI recommendations across Google & ChatGPT. | Enters `Target Domain` vs `Competitor Domain` in Rival Battle Mode → exports Markdown + JSON audit dossier. | **₹1,999/mo** (Pro) |

---

## 3. Functional Requirements — Phase 1 (Hackathon MVP)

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
* **Acceptance Criteria:** Partial failures degrade gracefully with per-surface status badges (`OK`, `NOT_PRESENT`, `ERROR`).

### `FR-3` · 4-Surface Divergence Matrix & Paradox Detector (`P0`)
* Cross-tabulate all extracted domains; compute **Cross-Engine Citation Overlap %** and surface the **Top Paradox Domain** (highest organic rank with lowest/zero AI citations).
* **Acceptance Criteria:** Matrix highlights Paradox targets in amber/red and AI-winning underdogs in emerald.

### `FR-4` · Community Consensus Hijacker & PAA Gap Panel (`P0`)
* Parse `discussion_and_forums[]` and `peopleAlsoAsk[]` to highlight Reddit/Quora threads winning AI visibility and surfacing uncovered buyer questions.

### `FR-5` · Rival Battle & Product Visibility Modes (`P1`)
* Side-by-side wins/losses across all 4 surfaces + AI shopping strip with `Product`/`Offer` attribute gaps.

### `FR-6` · On-Demand 2-URL Markdown Scraper & 6-Signal Passage Diff (`P0`)
* Select up to **2 URLs** (`~2 cr`); fetch clean Markdown via `GET /scrape?dynamic=false&formats=markdown` (`1 cr` each); score 6 deterministic GEO signals (`0–6`).

### `FR-7` · Before/After Flip Simulator & 1-Click Patch Export (`P0`)
* Interactive toggle `Before (X/6) → After (6/6)` + 1-click copyable Markdown + JSON-LD patch.

### `FR-8` · Live Credit Telemetry HUD & API Inspector Drawer (`P0`)
* Top navbar live `/account` credits + collapsible API Inspector (endpoint, cache_hit, credits, latency).

---

## 4. Functional Requirements — Phase 2 (V1 Cloud SaaS)

### `FR-9` · Vercel + Supabase Cloud Persistence (`P0 — V1 Cloud`)
* **Migration:** Replace local `better-sqlite3` with **Supabase Postgres** (project `aebysbidihkrwfsclhnc`, org `citeDiff`, region `ap-northeast-2`; planned migration to `ap-south-1` Mumbai for India latency optimization).
* **Tables:**
  * `cache_entries` — SHA-256 keyed response cache replacing SQLite
  * `credit_audit_log` — per-call credit telemetry log
  * `audit_runs` — full audit result history per user/session
  * `billing_orders` — Razorpay Payment Link IDs, amounts, statuses, webhook events
  * `subscriptions` — user plan entitlements (`free` / `pro` / `agency`)
* **Connection:** Supabase `Supavisor` transaction pooler (`port 6543`, `?pgbouncer=true`) required for serverless functions; use `SUPABASE_SERVICE_ROLE_KEY` (server-only, never `NEXT_PUBLIC_*`); `NEXT_PUBLIC_SUPABASE_URL` for browser SDK requests that respect RLS.
* **Indian ISP Caveat:** Some Indian ISPs intermittently throttle `*.supabase.co` browser SDK calls; server-side API routes bypass this via SSR cleanly.
* **Fallback:** `data/demo-snapshots.json` retained as zero-DB offline fallback for `Cached Demo` mode.
* **Acceptance Criteria:** `npx tsc --noEmit` clean; `npm run build` on Vercel succeeds; audit data persists across serverless cold starts.

### `FR-10` · Scrapingdog Studio — JSON/HTML/Media Preview Mode (`P1 — V1 Cloud`)
* **JSON Tree Preview:** Full collapsible JSON tree of raw Scrapingdog API responses (matching Scrapingdog's web playground experience), rendered client-side with copy/expand/collapse controls.
* **HTML & Markdown Split Preview:** Side-by-side raw HTML and clean Markdown views from `/scrape?formats=html,markdown,links,images,summary`.
* **Image Gallery:** Visual grid of images from `/google_images` (`10 cr/call`) — fields: `title`, `image`, `source`, `original`, `link`, `original_height`, `original_width`, `original_size`, `know_more_link`, `rank`, `is_product`, `is_licensable`, `is_video`.
* **Video Cards:** Thumbnail cards from `/google_videos` (`5 cr/call`) — fields: `title`, `link`, `thumbnail`, `duration`.
* **Multi-Format `/scrape`:** Use `formats=html,markdown,links,images,summary` to return structured JSON with all format keys simultaneously (not raw `res.text()`).
* **Acceptance Criteria:** Studio panel renders JSON tree in `< 200ms`; image/video tabs lazy-load on click; all format tabs toggle without re-fetching.

### `FR-11` · Multi-Format Export Engine (`P0 — V1 Cloud`)
* **JSON Export:** Full structured audit data as `citediff-audit-{query}-{date}.json`.
* **CSV Export:** Flat tabular matrix (`domain`, `organic_rank`, `aio_cited`, `aim_cited`, `chatgpt_cited`, `signal_score`) as `.csv`.
* **Markdown Export:** Existing audit report as `.md` file (already in FR-7, now downloadable).
* **PDF Export:** Client-side PDF generation using `jsPDF` or `@react-pdf/renderer` (browser-side, **zero Vercel serverless bundle size impact** — avoids `puppeteer` / `puppeteer-core` + `@sparticuz/chromium` which exceed Vercel's **250 MB** uncompressed function limit).
* **Acceptance Criteria:** PDF contains full audit matrix, 6-signal scores, and patch recommendations; generates in `< 3s` client-side; no server bundle size regression.

### `FR-12` · Agent Handoff Prompt Builder (`P1 — V1 Cloud`)
* **1-Click Copy-to-Cursor / Claude Code / Antigravity:** Generates a structured, ready-to-paste prompt containing:
  * GEO gap diagnostic summary (query, target domain, missing signals, AI surface scores)
  * Recommended `AGENTS.md`-compatible rule additions
  * Structured MCP JSON payload (if Cursor/Claude MCP agent integration detected)
  * `.mdc` rule file content block (for Cursor)
  * Direct copyable `system_prompt` block for Claude Code projects
* **Prompt Format Options:** Plain Markdown, JSON structured context, `.mdc` snippet.
* **Acceptance Criteria:** "Copy for [Cursor / Claude Code / Antigravity]" button copies a complete, immediately-usable prompt to clipboard; tested against CiteDiff's own `AGENTS.md` contract.

### `FR-13` · Razorpay Payment Links & Webhook Billing (`P0 — V1 Cloud`)
* **Checkout Trigger:** `POST /api/billing/create-link` calls `POST https://api.razorpay.com/v1/payment_links` with:
  ```json
  {
    "amount": 199900,
    "currency": "INR",
    "description": "CiteDiff Pro — 1 Month Subscription",
    "customer": { "name": "...", "email": "...", "contact": "..." },
    "callback_url": "https://citediff.app/billing/success",
    "callback_method": "get",
    "reference_id": "user_{userId}_{timestamp}"
  }
  ```
* **Webhook Verification:** `POST /api/webhooks/razorpay` MUST:
  1. Read raw body via `const rawBody = await req.text()` BEFORE any `JSON.parse()`.
  2. Verify `x-razorpay-signature` via HMAC SHA-256 (`RAZORPAY_WEBHOOK_SECRET`) using `crypto.timingSafeEqual`.
  3. Handle events: `payment_link.paid` (grant entitlement), `payment_link.cancelled`, `payment_link.expired`.
  4. Store webhook event IDs idempotently in `billing_orders` to prevent double-entitlement.
  5. Respond `200 OK` immediately.
* **Pricing (Razorpay Payment Links — INR):**
  * Free tier: 5 cached audits/month (no Razorpay interaction)
  * Pro: `₹1,999/mo` → `amount: 199900`
  * Agency: `₹7,999/mo` → `amount: 799900`
* **Acceptance Criteria:** Webhook signature verification tested with HMAC SHA-256; `payment_link.paid` grants plan entitlement in `subscriptions` table; idempotent replay safe.

---

## 5. Non-Functional Requirements

| Category | Hackathon MVP (Phase 1) | V1 Cloud SaaS (Phase 2) |
|---|---|---|
| **Security** | `SCRAPINGDOG_API_KEY` server-only; zero keys in client bundles or snapshot JSON. | + `SUPABASE_SERVICE_ROLE_KEY` server-only; `RAZORPAY_WEBHOOK_SECRET` server-only; Razorpay HMAC verified. |
| **Reliability** | SQLite SHA-256 caching; HTTP `429` backoff; `55s` timeout; offline `Cached Demo`. | + Supabase Postgres `Supavisor:6543` pooling; idempotent webhook replay; zero-DB `demo-snapshots.json` fallback. |
| **Performance** | `Cached Demo` `< 300ms`; `Live Run` `< 18s`. | + Vercel Edge-compatible DB pooling; PDF client-side `< 3s`; JSON tree render `< 200ms`. |
| **Testability** | 100% deterministic Vitest unit tests; `22/22` passing. | + Webhook signature unit tests; Supabase migration SQL tests; export engine tests. |
| **Bundle Size** | N/A (local Node). | No `puppeteer` / `better-sqlite3` in Vercel function bundle; use `jsPDF` client-side for PDF. |

---

## 6. Strict Scope Boundaries

**Phase 1 (Hackathon — Complete ✅):** Single-workspace local Next.js + SQLite workbench, 4-surface live + cached auditing, rival battle, product shopping strip, 2-URL Markdown diff, patch & report export.

**Phase 2 (V1 Cloud SaaS — Planned):** Vercel deployment, Supabase Postgres, Scrapingdog Studio JSON/Media preview, multi-format PDF/JSON/CSV export, Razorpay billing, 1-click agent handoff prompts.

**Always Out of Scope:** Multi-page site-wide crawling (> 2 URLs/audit), `LinkedIn Person Profile` (`50–100 cr`) calls, mandatory paid external LLM keys, raw `puppeteer` on Vercel.
