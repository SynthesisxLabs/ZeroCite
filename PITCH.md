# ZeroCite — 5-Slide Presentation Deck (`PITCH.md`)

> **Deck Scope:** 5 detailed slides ready for PPT / slide generation — covering **Problem Statement**, **Solution**, **Scrapingdog APIs Used**, **Architecture, Code Structure & How the Demo Works**, and **Team**.

---

## Slide 1 — Problem Statement: Ranking #1 on Google No Longer Guarantees AI Citations

### The Core Problem
Businesses and content teams still optimize for traditional blue-link SEO, yet buyers increasingly make decisions directly inside **Google AI Overviews**, **Google AI Mode**, and **ChatGPT**—where `#1` organic pages are routinely skipped.

### Verified Market & Search Reality
* **Massive AI Search Reach:** Google AI Overviews (~2B MAU), Google AI Mode (>1B MAU), and ChatGPT (>900M WAU) now answer high-intent queries before users click blue links.
* **Organic CTR Drop:** AI summaries reduce organic click-through rates by **45%–60%** *(Ahrefs / Pew Research, 2025–2026)*.
* **Blue Links ≠ AI Citations:** Overlap between Google's organic Top 10 and AI Overview citations fell from **76.1% → ~38%** *(Ahrefs, 2025–2026)*, and ChatGPT vs. Perplexity domain overlap is only **~11%** *(Profound / 5WPR Index)*.
* **Traditional SEO Tools Are Blind:** Classic SEO metrics explain only **4%–7%** of AI citation variance *(Josh Blyskal / Profound)*. Existing GEO trackers (*Profound* $399–$499/mo, *Otterly.ai*, *Peec AI*, *AthenaHQ*) are expensive US-centric dashboards that only count brand mentions—they don't diagnose **why** a page was skipped or generate the **exact fix**.

### Real Example (`razorpay.com` vs. `cashfree.com`)
* Query: `"best payment gateway for Indian startups"` (`google.co.in`)
* `razorpay.com` ranks **#1 organically** on Google, yet gets **0/3 AI citations** across AI Overview, AI Mode, and ChatGPT—while `cashfree.com`, ClearTax, and Reddit (`r/indianstartups`) capture the AI recommendations.

---

## Slide 2 — Solution: ZeroCite (Open-Source GEO Citation Debugger)

### What ZeroCite Does
ZeroCite turns AI citation debugging from guesswork into a **deterministic 4-surface audit + code-ready patch workflow**:

1. **Flexible Audit Scopes:** Run with **Query + Target + Rival** (`2-site Compare`), **Query + Target** (`1-site Audit`), or **Query-only** (`Discovery`) across `IN`, `US`, and `UK` regions.
2. **4-Surface Attribution Matrix:** Simultaneously inspects **Google Organic**, **Google AI Overview**, **Google AI Mode**, and **ChatGPT** to expose `PARADOX` pages (Top-3 organic rank with `0` AI citations), `AI_WINNER_UNDERDOG` pages, and `FORUM_HIJACKER` domains (Reddit/Quora).
3. **Deterministic 6-Signal Page Diff (`scorePageMarkdown`):** Scrapes both the omitted target page and the AI-cited winner page into Markdown and scores **6 concrete signals (`0–6`)**—no LLM guessing:
   * **Direct-Answer Lead:** 30–85 word declarative verdict in the opening 180 words
   * **Structured Comparison Table:** Markdown pipe table (≥3 rows) or HTML `<table>`
   * **Numerical & Price Density:** ≥6 quantitative tokens (`₹`, `%`, `ms`, etc.) and ≥6 per 500 words
   * **Freshness & Temporal Markers:** Explicit `2025` / `2026` / `Updated` recency cues
   * **PAA Question Alignment:** H2/H3 headings matching Google's *People Also Ask* questions
   * **Attribution & Schema Readiness:** Authority links, regulatory/source cues (`RBI`, `NPCI`, etc.), or `schema.org` / `application/ld+json`
4. **3-Way Actionable Patch Output:** Generates a copyable **Markdown Patch**, **Schema.org JSON-LD** (`FAQPage` for SaaS/guides or strict Merchant-ready `Product` schema), and a **Cursor / Claude Code Agent Prompt**—plus **Preview** (authentic light-mode Google All, AI Mode, and ChatGPT views), **Raw Telemetry**, and **Cloud Workspace** (Supabase + Razorpay + Scheduled Monitors).

---

## Slide 3 — Scrapingdog APIs Used (8 Endpoints, Contracts & Credit Math)

ZeroCite is powered by a unified Scrapingdog client (`src/lib/scrapingdog/client.ts`) with **SHA-256 request caching** (excluding `api_key`), **HTTP 429 retry with backoff**, **SSRF URL guards**, and **strict credit accounting**:

| Scrapingdog Endpoint | Role in ZeroCite | Key Parameters & Handling | Credit Cost |
|---|---|---|---|
| `GET /google` | SERP baseline, PAA questions, forums & inline AI Overview | `advance_search=true`, localized `country` (`in`/`us`/`uk`) | **10 cr** (5 cr std) |
| `GET /google/ai_overview` | Resolves standalone AI Overview when not inline | Resolves `page_token` **in the same request turn** (<2 min TTL) | **5 cr** |
| `GET /google/ai_mode` | Google AI Mode answer, `references[]`, images & shopping offers | Extracts `text_blocks[]`, source cards, and product/offer pricing | **10 cr** |
| `GET /chatgpt` | Live ChatGPT web-search citations & domain/brand mentions | Auto-fallback retry if optional params return HTTP 400 or empty `conversation[]` | **10 cr** |
| `GET /scrape` | HTML → Markdown extraction for Target & AI-Winner pages | Defaults to `dynamic=false` (`1 cr`); escalates to `dynamic=true` (`5 cr`) only if needed | **1 cr × 2** (up to 5 cr) |
| `GET /google_images` | Visual media search inside Scrapingdog Studio (`/api/media/images`) | On-demand image SERP inspection | **10 cr** |
| `GET /google_videos` | Video SERP lookup inside Scrapingdog Studio (`/api/media/videos`) | On-demand video SERP inspection | **5 cr** |
| `GET /account` | Live credit balance & plan telemetry (`/api/telemetry`) | Redacts secrets; tracks session savings from cache hits | **0 cr** |

* **Total Full Live Audit Cost:** **~32–37 credits** (`<₹0.60/audit` at Scrapingdog Lite rates), dropping to **0 credits** on cache hits or in Cached Demo mode.

---

## Slide 4 — Architecture, Code Structure & How the Demo Works

### 1. Codebase Structure (Next.js 16 App Router + TypeScript)
```text
src/
├── app/
│   ├── page.tsx                        # Landing page (Taste Skill UI + 4-surface overview + before/after)
│   ├── login/page.tsx                  # ZeroCite Cloud auth portal (WelcomeLanding.tsx)
│   ├── audit/ & dashboard/             # Tessera Work OS workbench + honest loading shell
│   └── api/
│       ├── audit/route.ts              # POST /api/audit (Zod validation, rate limit, quota, pipeline)
│       ├── telemetry/route.ts          # Scrapingdog /account + session cache savings
│       ├── studio/scrape/ & media/     # Scrapingdog Studio + image/video routes
│       ├── billing/ & webhooks/razorpay/ # Razorpay Payment Links & plan verification
│       └── monitors/ & cron/monitors/  # Scheduled GEO checks (Vercel cron)
├── lib/
│   ├── scrapingdog/client.ts           # 8-endpoint HTTP client, SHA-256 cache, 429 retries, secret redaction
│   ├── collector.ts                    # Parallel 4-surface live fetcher + 2-page Markdown scraper
│   ├── snapshots.ts                    # 3 offline demo snapshots + hydration into CollectedFourSurfaces
│   ├── geo/
│   │   ├── report.ts                   # executeAuditPipeline() — switches Cached Demo vs Live Run
│   │   ├── matrix.ts                   # buildDivergenceMatrix(), selectTwoScrapeUrls(), buildRivalScorecard()
│   │   ├── diff.ts                     # scorePageMarkdown() — deterministic 6-signal scorer (0–6)
│   │   ├── patcher.ts                  # buildPassageDiffAndPatches() — Markdown, JSON-LD & Agent Prompt
│   │   └── exporter.ts                 # Markdown / JSON report export builder
│   └── storage/ & supabase/            # Supabase Postgres persistence + in-memory/demo fallback
└── components/
    ├── dashboard/tessera-dashboard.tsx # 4-zone dark Work OS shell, collapsible right rail, controls
    └── audit/                          # DiagnosisLens, light-mode PreviewLens, RawTelemetryLens
```

### 2. End-to-End Request Flow (`POST /api/audit`)
1. **Validate & Guard (`api/audit/route.ts`):** Validates `query` (required), optional `targetDomain`, optional `competitorDomain`, `country`, and `mode` (`cached` | `live`); enforces per-IP rate limits (`30/min`) and optional auth/quota checks (`5` free cached audits/mo when enforced).
2. **Collect (`report.ts`):** Branches cleanly on `mode`:
   * **`mode: "cached"`** → Calls `findMatchingDemoSnapshot(query, country)` and `hydrateSnapshotIntoCollected(...)`.
   * **`mode: "live"`** → Calls `collectFourSurfacesLive(...)` (parallel Scrapingdog `/google`, `/google/ai_mode`, `/chatgpt`, plus immediate `/google/ai_overview` if needed).
3. **Analyze & Scrape (`matrix.ts` + `collector.ts`):** `buildDivergenceMatrix` normalizes domains across all 4 surfaces and tags `PARADOX` / `AI_WINNER_UNDERDOG` / `FORUM_HIJACKER`. `selectTwoScrapeUrls` picks the Target URL and top non-forum AI-Winner URL, and scrapes both (live) or loads snapshot Markdown (cached).
4. **Score & Patch (`diff.ts` + `patcher.ts`):** `scorePageMarkdown` scores both pages (`0–6`), and `buildPassageDiffAndPatches` outputs the **Markdown block**, **JSON-LD (`FAQPage` / `Product`)**, and **Cursor / Claude Code prompt**.

### 3. How the Demo Works (`0 Credits` Instant Mode vs. Live Run)
* **3 Curated Presets (`STAGE_PRESETS` in `use-audit-workbench.ts`):**
  1. **Payment Gateways (IN):** `"best payment gateway for Indian startups"` (`razorpay.com` vs. `cashfree.com`) — demonstrates `#1` organic `PARADOX` (`2/6` signals, `0/3` AI) and `FAQPage` JSON-LD patch.
  2. **Whey Protein < ₹3,000 (IN):** `"best whey protein under 3000 in India"` (`muscleblaze.com` vs. `avvatarindia.com`) — demonstrates `shopping_results` commercial offers and strict Google `Product` / `Offer` schema patch.
  3. **Web Scraping API (US):** `"best web scraping API for AI agents"` (`scrapingdog.com` vs. `brightdata.com`) — demonstrates US dev-tool SERP & live API knockout.
* **Why the Demo Is Fast & Honest:** In `Cached` mode, `snapshots.ts` hydrates saved 4-surface JSON + saved Target/Winner Markdown locally at **0 Scrapingdog credits** (`1ms` latency), while running the **exact same** `buildDivergenceMatrix`, `scorePageMarkdown`, and `buildPassageDiffAndPatches` code as a Live Run. Switching to **Live Run** swaps only the data-fetching layer to real-time Scrapingdog calls (`~32–37` credits if uncached).

---

## Slide 5 — Team (`Team L0QIX`)

**Built by a team of 3:**
1. **Daksh Hiran**
2. **Lakshit Soni**
3. **Nikhil Mahajan**

* **Project:** ZeroCite — Open-Source GEO Citation Debugger (`github.com/SynthesisxLabs/CiteDiff`)

