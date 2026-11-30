# Research & Development (R&D) Technical Dossier: ZeroCite

> **Purpose:** Primary-source technical validation, scoring calibration, API failure-mode analysis, cloud architecture research, and competitive field synthesis driving ZeroCite's architecture.  
> **Updated:** November 30, 2026 — V1 Cloud SaaS Expansion

---

## 1. Empirical GEO Research Backing ZeroCite's 6-Signal Model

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
  * **ChatGPT** skews toward high-authority editorial domains and crisp structured lists/tables.

### 1.3 GEO Market Size & Buyer Adoption (Primary-Source Verified, 2025–2026)
| Metric | Data Point | Source |
|---|---|---|
| Global GEO market size (2026) | **$1.08B – $2.70B** | MarketsandMarkets / Grand View Research |
| Projected GEO market (2030–2032) | **$17.1B – $33.7B** (13.6%–50%+ CAGR) | IDC / Mordor Intelligence |
| AI Visibility monitoring segment | **~35% of GEO segment share** | Grand View Research 2025 |
| Cloud deployment share | **~67% of GEO deployments** | MarketsandMarkets 2025 |
| AI search reach — Google AI Overviews | **~2B MAU** | Google I/O 2025 |
| AI search reach — Google AI Mode | **>1B MAU** | Google Marketing Live 2025 |
| AI search reach — ChatGPT | **>900M WAU** | OpenAI 2025 |
| AI-generated summary CTR impact | **45%–60% reduction in organic CTR** | Ahrefs / Pew Research 2025–2026 |
| Enterprise marketers planning GEO | **92% plan AI search optimization** | eMarketer / ConvertMate 2025 |
| Enterprise marketers executing GEO | **40.6% actively executing** | eMarketer 2025 |
| Budget commitment timeline | **>54% planning in 3–6 month windows** | ConvertMate 2025 |

**R&D Takeaway:** The 92% vs 40.6% gap = **51.4% of enterprise marketers who have intent but no tool** — ZeroCite's exact target. At `<₹0.60/audit`, ZeroCite makes GEO diagnostics accessible to Indian D2C, SaaS growth, and agency teams that can't justify `$295–$495/mo` US-priced competitors.

---

## 2. Architecture Trade-Off R&D: Deterministic Local Diff vs. `ai_query` / External LLMs

| Option | Scrapingdog Credit Cost | Latency | Determinism & Offline Tests | Decision |
|---|---|---|---|---|
| **A. `/scrape` + `ai_query` / `ai_extract_rules`** | `1 + 10 = 11 cr` per page (`22 cr` for 2 pages) | High (upstream LLM latency) | Non-deterministic; cannot render exact side-by-side passage diff | **Rejected for Core Diff** |
| **B. `/scrape?dynamic=false&formats=markdown` + Local Deterministic Engine** | **`1 cr` per page (`2 cr` total)** | `< 10ms` local scoring | **100% deterministic**, Vitest-testable, returns raw plain-text Markdown (`res.text()`, not JSON) with zero external LLM key | **Selected** |

* **Cost Reduction & `dynamic=false` Override:** Explicitly setting `dynamic=false` prevents `/scrape` from defaulting to headless Chrome (`5 cr`), achieving an **11x lower credit cost** vs AI extractors (`2 cr` vs `22 cr`) and keeping a full audit at **`~32–37` credits**.
* **SPA Fallback Rule:** Because static HTML scraping (`1 cr`) misses client-rendered React/Angular sites, `ZeroCite` checks `markdown.trim().length < 400` and escalates once to `dynamic=true` (`5 cr`) only when needed.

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
3. **`FAQPage` Policy Nuance:** Google deprecated `FAQPage` rich snippets for most standard commercial SERPs, **however** valid `FAQPage` (`mainEntity[]` → `Question` → `acceptedAnswer.Answer`) remains clean machine-readable Q&A structure for LLM crawlers. ZeroCite explicitly labels `FAQPage` patches as **"LLM / GEO Machine-Readability Markup (not Google SERP Rich Snippets)"** for total honesty.

---

## 5. Scrapingdog Operational Mechanics & Failure Modes

Verified against `https://www.scrapingdog.com/documentation/`:

### 5.1 Upstream Timeout & HTTP Error Handling Matrix
| Status | Meaning (Verified Docs) | ZeroCite Client Behavior |
|---|---|---|
| `200` | Success — data returned | Persist in Supabase `cache_entries`; log credits in `credit_audit_log`. |
| `202` | Accepted & queued for processing | Poll/retry cleanly with bounded backoff; do not cache incomplete body. |
| `400` | Bad request / invalid params | Fail fast for that surface; log exact endpoint & sanitized params (never log `api_key`). |
| `401` | Invalid or missing API key | Surface actionable banner (`Check SCRAPINGDOG_API_KEY in .env.local`). |
| `403` | Plan excludes this API | Surface surface-level badge (`Plan Upgrade Required`) without crashing audit. |
| `404` / `410` | Resource missing / target returned no content | Mark surface `NO_CONTENT`; never cache (`0` credits charged by Scrapingdog). |
| `429` | Concurrency / rate limit exceeded | Exponential backoff (`800ms -> 1600ms -> 3200ms` + jitter) under semaphore (`max 3`). |
| `> 55s` | Approaching Scrapingdog `60s` timeout | `AbortController` cancels cleanly at `55s`; partial surfaces still render. |

### 5.2 Confirmed Schema Quirks (Verified Against Live Docs)
1. **`/google`:** Normalize **both** `peopleAlsoAsk` (`snippet`, `link`) and `people_also_ask` (`answers`, `rank`, `id`). Use `discussion_and_forums` (**singular** key name!), `organic_results` (fallback `organic_data`), and `ai_overview.scrapingdog_link` (**strict 2-minute TTL**).
2. **`/google/ai_mode`:** Returns `text_blocks`, `references`, `shopping_results`, `inline_images`, `inline_videos` (no `reconstructed_markdown` or `follow_up_questions`).
3. **`/chatgpt`:** Accepts `prompt` plus optional `country` and `web_search`; returns `conversation[]` (`role`, `message` / `response[]` blocks) with **no top-level `citations`, `sources`, `links`, or `markdown` keys**.
4. **`/scrape` (`dynamic=false&formats=markdown`):** Returns **raw Markdown text (`res.text()`)**, not a JSON wrapper; must explicitly pass `dynamic=false` (`1 cr`) to avoid `5 cr` default JS rendering.
5. **`/scrape` multi-format (`formats=html,markdown,links,images,summary`):** Returns a **JSON object** with keys `html`, `markdown`, `links[]`, `images[]`, `summary` — not raw text. Used in Scrapingdog Studio mode (Phase 2 FR-10).
6. **`/google_images`:** `GET https://api.scrapingdog.com/google_images` — costs **10 credits/call** (*Scrapingdog docs, verified 2024*). Returns `images_results[]` with fields: `title`, `image`, `source`, `original`, `link`, `original_height`, `original_width`, `original_size`, `know_more_link`, `rank`, `is_product`, `is_licensable`, `is_video`.
7. **`/google_videos`:** `GET https://api.scrapingdog.com/google_videos` — costs **5 credits/call** (*Scrapingdog docs*). Returns video items: `title`, `link`, `thumbnail`, `duration`.
8. **`/account` Security & Field Math:** Scrapingdog `/account` returns `requestLimit`, `requestUsed`, `threadCount`, `concurrency_limit`, `validity`, `pack` **AND also echoes `"apiKey"`, `"email"`, `"username"`**—and has NO `remainingCredits` field. Server routes MUST compute `remainingCredits = requestLimit - requestUsed` and strictly strip `apiKey`, `email`, and `username` before responding to the client.

---

## 6. Vercel Serverless Architecture Constraints (Phase 2 Research)

Verified against `vercel.com/docs` and `vercel.com/kb` (2025):

### 6.1 Bundle Size Limits
| Constraint | Vercel Limit | ZeroCite Impact |
|---|---|---|
| Serverless function (uncompressed) | **250 MB max** | `better-sqlite3` (.node binary) + `puppeteer` (~280 MB) **both exceed this** |
| Large Functions (`VERCEL_SUPPORT_LARGE_FUNCTIONS=1`) | Up to 5 GB (Fluid compute, Enterprise) | Not needed if PDF is client-side |
| Hobby default timeout | **10s** (`maxDuration` configurable) | Must set `maxDuration: 60` for `/api/audit` |
| Edge functions | No Node.js native modules | `better-sqlite3` / `node:sqlite` **cannot run on Edge** |

### 6.2 `better-sqlite3` Breaks on Vercel — Why
* Vercel deployment bundles are **read-only** after deploy; WAL journal lock files cannot be created in read-only paths.
* `/tmp` is **ephemeral per cold start** — all SQLite data evaporates between requests.
* `.node` native addon compilation fails during Vercel build (no cross-compilation context for the target Lambda runtime).
* **Solution:** Migrate to **Supabase Postgres** via `Supavisor:6543` transaction pooling for serverless-safe persistent queries.

### 6.3 Vercel PDF Generation — Safe Approach
| Approach | Bundle Size | Vercel Safe | Decision |
|---|---|---|---|
| `puppeteer` (full) | ~280 MB | ❌ Exceeds 250 MB limit | Rejected |
| `puppeteer-core` + `@sparticuz/chromium` | ~100–150 MB compressed | ⚠️ Borderline; tricky cold start | Deferred |
| `@react-pdf/renderer` (server-side) | ~8–12 MB | ✅ Safe | Candidate |
| `jsPDF` (client-side only) | ~0 MB server | ✅ Zero server bloat | **Selected for V1** |
| Browser `window.print()` / `@media print` CSS | ~0 MB server | ✅ Zero server bloat | Supplementary |

**Decision:** Use `jsPDF` (client-side) for V1 PDF export. Zero Vercel serverless bundle impact. `@react-pdf/renderer` considered for V2 if server-side PDF generation (e.g., for email delivery) becomes needed.

---

## 7. Supabase Architecture Research (Phase 2)

Verified against `supabase.com/docs` and **Supabase MCP inspection** (this session):

### 7.1 Connected Supabase Account (MCP Verified)
| Field | Value |
|---|---|
| **Organization ID** | `gxtrgndlrujgyavkljmr` (slug: `gxtrgndlrujgyavkljmr`, name: `citeDiff`) |
| **Project ID** | `aebysbidihkrwfsclhnc` |
| **Project Name** | `chetanamrta@gmail.com's Project` |
| **Region** | `ap-northeast-2` (Seoul) |
| **Status** | `ACTIVE_HEALTHY` |
| **Postgres Version** | `17.12.0.002` (engine v17, GA release channel) |
| **Created** | `2026-11-30T06:57:40Z` |
| **DB Host** | `db.aebysbidihkrwfsclhnc.supabase.co` |

> **Note:** Region is currently `ap-northeast-2` (Seoul). Consider migration to `ap-south-1` (Mumbai) in a new project for optimal India latency in production. Free plan supports 2 active projects; current project is healthy and active.

### 7.2 Supabase Free Plan Constraints
| Constraint | Limit |
|---|---|
| Active projects | **2** |
| Database storage | **500 MB** |
| Standard egress | **5 GB** (+ 5 GB cached) |
| Inactivity pause | **After 7 days of no activity** |
| Connection pooling | `Supavisor` on **port 6543** (`?pgbouncer=true` required for serverless) |

### 7.3 Key Management Rules
* `NEXT_PUBLIC_SUPABASE_URL` — safe for browser SDK (respects RLS); can be `NEXT_PUBLIC_*`.
* `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable `sb_publishable_...`) — safe for browser SDK; respects Row Level Security policies.
* `SUPABASE_SERVICE_ROLE_KEY` (secret `sb_secret_...`) — **bypasses RLS**; must NEVER be `NEXT_PUBLIC_*`; server-only; never committed to git.

### 7.4 Planned ZeroCite Supabase DDL (Phase 2 Blueprint)
See `supabase/migrations/0001_init_zerocite.sql` for full DDL. Tables:
* **`cache_entries`** — `(id, cache_key TEXT UNIQUE, endpoint TEXT, response JSONB, credits_used INT, created_at, expires_at)`
* **`credit_audit_log`** — `(id, endpoint TEXT, cache_hit BOOL, credits_used INT, latency_ms INT, status INT, created_at)`
* **`audit_runs`** — `(id, user_id UUID, query TEXT, target_domain TEXT, competitor_domain TEXT, country TEXT, result JSONB, signal_score INT, created_at)`
* **`billing_orders`** — `(id, user_id UUID, payment_link_id TEXT UNIQUE, amount INT, currency TEXT, status TEXT, razorpay_event_id TEXT UNIQUE, created_at, updated_at)`
* **`subscriptions`** — `(id, user_id UUID UNIQUE, plan TEXT CHECK plan IN ('free','pro','agency'), valid_until TIMESTAMPTZ, created_at, updated_at)`

---

## 8. Razorpay Payment Links & Webhook Architecture (Phase 2 Research)

Verified against `razorpay.com/docs` (primary source, 2024–2025):

### 8.1 `POST /v1/payment_links` — Verified Required Fields
| Field | Type | Required | Notes |
|---|---|---|---|
| `amount` | Integer | **Required** | In smallest currency unit (paise for INR — ₹1,999 = `199900`) |
| `currency` | String | **Required** | ISO 3-letter code (`"INR"`, `"USD"`) — defaults to `"INR"` if omitted |
| `description` | String | Optional (recommended) | Purpose description shown to payer |
| `customer.name` | String | Optional | Pre-fills checkout form |
| `customer.email` | String | Optional | Pre-fills & sends confirmation email |
| `customer.contact` | String | Optional | Pre-fills phone field |
| `callback_url` | String | Optional | Absolute URL for post-payment redirect |
| `callback_method` | String | Conditionally required | **Must be `"get"` if `callback_url` is set** |
| `reference_id` | String | Optional (recommended) | Your internal idempotency key |

**Callback Query Params (appended by Razorpay):** `razorpay_payment_id`, `razorpay_payment_link_id`, `razorpay_payment_link_status`, `razorpay_signature`.

### 8.2 Webhook Signature Verification (Critical Rule)
```typescript
// CORRECT — raw body BEFORE JSON.parse()
const rawBody = await req.text();  // ← MUST come first
const signature = req.headers.get('x-razorpay-signature') ?? '';
const expectedSig = crypto
  .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
  .update(rawBody)
  .digest('hex');
if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
  return new Response('Unauthorized', { status: 401 });
}
const event = JSON.parse(rawBody); // ← parse AFTER verification
```

> **Why:** `req.json()` alters key ordering / whitespace, breaking the HMAC. Always `await req.text()` first.

### 8.3 Webhook Events to Handle
| Event | Action |
|---|---|
| `payment_link.paid` | Grant plan entitlement in `subscriptions`; mark `billing_orders.status = 'paid'` |
| `payment_link.cancelled` | Mark order cancelled; optionally notify user |
| `payment_link.expired` | Mark order expired; optionally prompt re-checkout |

### 8.4 ZeroCite Unit Economics
| Plan | Price | Credits/month | Audits/month (est.) | Cost per audit |
|---|---|---|---|---|
| Free | ₹0 | 5 cached demo audits | 5 (offline cache only) | ₹0 |
| Pro | ₹1,999/mo | 2,000 Scrapingdog credits | ~54 full live audits (@ 37 cr each) | **~₹37/audit** |
| Agency | ₹7,999/mo | 10,000 credits | ~270 full live audits | **~₹30/audit** |

> Scrapingdog Lite plan: $40 / 200K credits → ~5,400–6,250 audits/month → **`<₹0.60/audit`** at infrastructure level. Pro plan margin: ~**₹1,939/mo** (97%) net of Scrapingdog variable cost at median usage.

---

## 9. Agent-to-Agent Prompt & MCP Handoff Research (Phase 2)

### 9.1 Cursor `.mdc` Rule Format
Cursor uses `.cursor/rules/*.mdc` files (or legacy `.cursorrules`) as project-scoped agent instructions. ZeroCite's Agent Handoff Generator will produce:
```markdown
---
description: ZeroCite GEO Gap Fix — {query}
globs: **/*.md, **/*.json
alwaysApply: false
---
# GEO Citation Gap Diagnostic
Target: {targetDomain} | Query: "{query}"
Missing Signals: {missingSignals}
## Recommended Fixes
{markdownPatch}
## Schema.org Patch (JSON-LD)
{jsonLdPatch}
```

### 9.2 Claude Code Project Instructions Format
Claude Code projects support a `claude.md` / `CLAUDE.md` project context file and a system prompt override. ZeroCite exports a **copy-to-clipboard block** in `CLAUDE.md`-compatible Markdown format.

### 9.3 MCP JSON Payload Format
For agents using ZeroCite as an MCP server (future `/mcp/audit` endpoint):
```json
{
  "tool": "zerocite_audit",
  "inputs": {
    "query": "best payment gateway for Indian startups",
    "targetDomain": "razorpay.com",
    "competitorDomain": "cashfree.com",
    "country": "in"
  },
  "outputs": {
    "paradoxDomain": "razorpay.com",
    "signalScore": { "target": 2, "winner": 6 },
    "missingSingals": ["directAnswerLead", "comparisonTable", "paaAlignment", "schemaReadiness"],
    "patch": "..."
  }
}
```

---

## 10. Competitive Hackathon Field Insights (`75` Normalized Teams / `163` Registrants)

Analysis of the event registration sheet (`Nov 29, 2026`) confirmed:
* **`L0QIX` (`ZeroCite`) holds 100% exclusive GEO AI-search debugging whitespace** across all `75` teams.
* **28 teams (`37.3%`)** pitched off-track/non-scraping apps; **17 teams (`22.7%`)** crowded into generic "market/trend/competitor radar" wrappers; only **8 teams (`10.7%`)** explicitly referenced Scrapingdog.
* **Three targeted prototype upgrades derived directly from the strongest adjacent entrants:**
  1. **Product Visibility Strip** (neutralizes `Synaptic`'s `Cherry` AI-shopping thesis using `ai_mode.shopping_results` + `inline_shopping`).
  2. **Rival Citation Battle (`Domain A vs Domain B`)** (neutralizes `Web Nova`'s adversarial framing).
  3. **Deterministic Before (`X/6`) → After (`6/6`) Flip Simulator** (beats `Trikarya`'s synthetic agent roleplay with hard Markdown evidence).

---

## References
1. Aggarwal, P. et al. *"GEO: Generative Engine Optimization."* ACM KDD 2024 (`https://arxiv.org/abs/2311.09735`).
2. Google Search Central — *Structured Data Guidelines (`Product`, `Offer`, `AggregateRating`, `FAQPage`)* (`https://developers.google.com/search/docs/appearance/structured-data`).
3. Scrapingdog Documentation — *Getting Started, Error Codes, `/google`, `/google/ai_overview`, `/google/ai_mode`, `/chatgpt`, `/scrape`, `/google_images`, `/google_videos`, `/account`* (`https://www.scrapingdog.com/documentation/`) — `/google_images`: 10 cr/call; `/google_videos`: 5 cr/call; `/scrape` multi-format JSON response with `formats=html,markdown,links,images,summary`.
4. Razorpay Docs — *Payment Links API (`POST /v1/payment_links`)*, *Webhook Signature Verification* (`https://razorpay.com/docs/`) — `amount` in paise; `callback_method: "get"` required when `callback_url` set; `await req.text()` before HMAC.
5. Supabase Docs — *Free Plan Limits, Supavisor Pooling (`port 6543`), RLS Key Types, India ISP caveat* (`https://supabase.com/docs/`) — MCP inspection confirmed org `citeDiff` (`gxtrgndlrujgyavkljmr`) / project `aebysbidihkrwfsclhnc` / region `ap-northeast-2` / status `ACTIVE_HEALTHY`.
6. Vercel Docs — *Serverless Function Bundle Limits (250 MB), `better-sqlite3` incompatibility, PDF via `jsPDF` / `@react-pdf/renderer`* (`https://vercel.com/docs/`).
7. Industry GEO Benchmarks (2025–2026) — *Profound* / *Josh Blyskal* (`4%–7%` variance & `11.0%` overlap), *Ahrefs* (`76.1%` -> `38%` Top-10 AIO overlap), *5WPR AI Citation Index*, *eMarketer / ConvertMate* (`92% vs 40.6%`), *Pew Research* (`45%–60%` CTR drop), *MarketsandMarkets / Grand View Research* (`$1.08B–$2.70B` → `$17.1B–$33.7B`).
