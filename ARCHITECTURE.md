# ZeroCite Architecture & Verified Scrapingdog Contracts

## 1. Core Engineering Invariants
1. **Strict Server-Only Key Isolation:** `SCRAPINGDOG_API_KEY` is read exclusively inside server-side modules (`src/lib/scrapingdog/`) via `process.env.SCRAPINGDOG_API_KEY`. Zero client exposure, zero `NEXT_PUBLIC_*` env vars, zero keys in committed snapshot JSONs.
2. **Credit Protection (Cache-First Architecture):** Every Scrapingdog call computes `sha256(endpoint + sortedQueryParams)`. Successful `200` responses persist in cache; `4xx/5xx` responses are **never cached** (Scrapingdog never charges failed requests).
3. **Concurrency Semaphore & Backoff:** Caps outbound concurrency safely below `concurrency_limit` (default max `3` parallel calls), retries HTTP `429` with exponential backoff + jitter, and enforces a `55s` abort timeout (under Scrapingdog's `60s` server timeout).
4. **Immediate `ai_overview` TTL Resolution:** When `/google` returns `ai_overview.scrapingdog_link`, the orchestrator calls `GET /google/ai_overview` synchronously in the same pipeline execution—before Google's **2-minute** fallback link expires.
5. **Phase 1 (Hackathon):** `better-sqlite3` on Node server runtime with `serverExternalPackages: ['better-sqlite3']` in `next.config.ts`.
6. **Phase 2 (Vercel Cloud):** Migrate to **Supabase Postgres** (`Supavisor:6543`, `?pgbouncer=true`) — `better-sqlite3` and `node:sqlite` both incompatible with Vercel's read-only bundle and ephemeral `/tmp`.

---

## 2. Verified Scrapingdog JSON Response Contracts

Parsers in `src/lib/parsers.ts` MUST handle exact Scrapingdog keys (validated against `https://www.scrapingdog.com/documentation/`):

### 1. Google Search API (`GET https://api.scrapingdog.com/google`) — `5 cr` (`10 cr` with `advance_search=true`)
* `organic_results[]` *(fallback `organic_data`)*: `{ title, link, displayed_link, snippet, rank }` (fallback `position`).
* `discussion_and_forums[]` *(singular key name!)*: `{ link, source, extensions }` — captures Reddit/Quora threads stealing AI citations.
* `peopleAlsoAsk[]` *(fallback `people_also_ask[]`)*: `{ question, snippet?, answers?, title?, link?, rank? }`.
* `inline_shopping[]`: `{ title, price, extracted_price, source, link, rating, reviews }`.
* `ai_overview`: direct `{ text_blocks, references }` OR async `{ url, scrapingdog_link }` -> immediately call `GET https://api.scrapingdog.com/google/ai_overview` (`5 cr`) to retrieve `text_blocks` + `references`.

### 2. Google AI Mode API (`GET/POST https://api.scrapingdog.com/google/ai_mode`) — `10 cr`
* `text_blocks[]`: `{ type: "paragraph" | "heading" | "list", snippet, items? }`.
* `references[]`: `{ title, link, snippet, source, thumbnail, favicon, index }` (includes hidden reference extraction).
* `shopping_results[]`: present on commercial/product prompts (powers **Product Visibility Mode** at zero extra credit cost).
* `inline_images[]`, `inline_videos[]`.
* *Negative guard:* Do **not** depend on `reconstructed_markdown`, top-level `markdown`, or `follow_up_questions`.

### 3. ChatGPT Scraper API (`GET https://api.scrapingdog.com/chatgpt`) — `10 cr`
* Parameters: `prompt` (required), plus optional `country` and `web_search`.
* `conversation[]`: `{ role: "user" | "assistant", message?, response?: [{ type, text?, items? }] }`.
* *Negative guard:* Scrapingdog's `/chatgpt` schema has **no top-level `citations`, `sources`, `links`, or `markdown` keys**.

### 4. General Scrape — Markdown Mode (`GET https://api.scrapingdog.com/scrape`) — `1 cr` default
* Always call with `dynamic=false&formats=markdown` (`1 cr`) — response body is **raw Markdown plain text (`await res.text()`)**, not JSON.
* Escalate once to `dynamic=true` (`5 cr`) ONLY if returned Markdown length `< 400` characters.
* Run only on top **Organic #1 (AI-Skipped)** URL and top **AI-Cited Winner** URL (`~2 cr` total).

### 5. General Scrape — Studio Multi-Format Mode (`GET https://api.scrapingdog.com/scrape`) — Phase 2
* Call with `formats=html,markdown,links,images,summary` — returns a **JSON object** (not raw text):
  ```json
  {
    "html": "<!DOCTYPE html>...",
    "markdown": "# Heading\n...",
    "links": ["https://...", ...],
    "images": ["https://img...", ...],
    "summary": "Brief AI summary of page content..."
  }
  ```
* Used for Scrapingdog Studio preview panel (FR-10).

### 6. Google Images API (`GET https://api.scrapingdog.com/google_images`) — **`10 cr`** (verified)
* Parameters: `api_key`, `query`.
* Returns `images_results[]`:
  ```json
  {
    "title": "...",
    "image": "https://encrypted-tbn0.gstatic.com/...",
    "source": "site.com",
    "original": "https://site.com/image.jpg",
    "link": "https://site.com/page",
    "original_height": 400,
    "original_width": 600,
    "original_size": "24KB",
    "know_more_link": "...",
    "rank": 1,
    "is_product": false,
    "is_licensable": false,
    "is_video": false
  }
  ```

### 7. Google Videos API (`GET https://api.scrapingdog.com/google_videos`) — **`5 cr`**
* Parameters: `api_key`, `query`.
* Returns video items: `{ title, link, thumbnail, duration }`.

### 8. Account Telemetry (`GET https://api.scrapingdog.com/account`) — `0 cr`
* Cached `15s` in memory; computes `remainingCredits = requestLimit - requestUsed` and exposes ONLY whitelisted HUD metrics.
* **Security guard:** Upstream `/account` JSON includes **`apiKey`**, **`email`**, and **`username`**—NEVER forward raw upstream JSON to client.

---

## 3. GEO Engine Specification (`src/lib/geo/`)

### A. 4-Surface Divergence, Rival Battle & Product Mode
* Normalize URLs to apex domain (`hostname.replace(/^www\./, "")`).
* Cross-tabulate every discovered domain across:
  1. Google Organic Rank (`#1–#10`)
  2. Google AI Overview Cited? (`Yes/No` + reference index)
  3. Google AI Mode Cited? (`Yes/No` + reference index)
  4. ChatGPT Mentioned? (`Yes/No` + extracted brand/domain match)
* Surface **Paradox Target** (highest organic rank with lowest AI visibility), **Rival Steals**, **Community Hijackers** (`discussion_and_forums`), and **AI Shopping Sellers**.

### B. Deterministic 6-Signal Passage Diff
1. **Direct-Answer Lead (`0–1`):** `35–80` word definitional summary within first `180` words.
2. **Comparison Table Presence (`0–1`):** Markdown pipe tables (`|---|---|`) or structured `<table>` spec blocks.
3. **Numerical & Price Density (`0–1`):** Concrete figures, ₹/`$` prices, percentages, or benchmarks per 500 words.
4. **Freshness & Temporal Signals (`0–1`):** Explicit `2025`/`2026` dates, changelogs, or version tags.
5. **PAA Question Coverage (`0–1`):** Headings aligned with `peopleAlsoAsk[].question` tokens.
6. **Attribution & Schema Readiness (`0–1`):** Outbound source cues + `FAQPage` / `Product` / `Offer` JSON-LD readiness.

Outputs **Before (`X/6`) → After (`6/6`) Simulator** + **1-Click Copyable Markdown & JSON-LD Patch**.

---

## 4. Phase 2 — Vercel + Supabase Cloud Architecture

### A. Deployment Stack
```
User Browser → Vercel Edge (Next.js App Router)
                ↓ Server Components / API Routes
           Supabase Postgres (Supavisor:6543, ?pgbouncer=true)
                ↓ cache_entries, credit_audit_log, audit_runs, billing_orders, subscriptions
           Scrapingdog APIs (server-only, SCRAPINGDOG_API_KEY)
           Razorpay Payment Links (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET)
           Razorpay Webhooks → /api/webhooks/razorpay (RAZORPAY_WEBHOOK_SECRET, HMAC SHA-256)
```

### B. Supabase Connection (MCP-Verified Account)
| Field | Value |
|---|---|
| Org | `citeDiff` (`gxtrgndlrujgyavkljmr`) |
| Project | `aebysbidihkrwfsclhnc` |
| Region | `ap-northeast-2` (Seoul; plan Mumbai `ap-south-1` for V2) |
| DB Host | `db.aebysbidihkrwfsclhnc.supabase.co` |
| Pooler (serverless) | `aws-0-ap-northeast-2.pooler.supabase.com:6543?pgbouncer=true` |
| Postgres Version | `17.12.0.002` |
| Status | `ACTIVE_HEALTHY` |

### C. Supabase DDL Blueprint (see `supabase/migrations/0001_init_zerocite.sql`)
```sql
-- cache_entries: replaces SQLite cache_entries
CREATE TABLE cache_entries (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key   TEXT NOT NULL UNIQUE,
  endpoint    TEXT NOT NULL,
  response    JSONB NOT NULL,
  credits_used INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ
);

-- credit_audit_log: replaces SQLite credit_audit_log
CREATE TABLE credit_audit_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint    TEXT NOT NULL,
  cache_hit   BOOL NOT NULL DEFAULT false,
  credits_used INT NOT NULL DEFAULT 0,
  latency_ms  INT,
  status      INT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- audit_runs: new — full audit history
CREATE TABLE audit_runs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID,
  query           TEXT NOT NULL,
  target_domain   TEXT,
  competitor_domain TEXT,
  country         TEXT NOT NULL DEFAULT 'in',
  result          JSONB NOT NULL,
  signal_score    INT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- billing_orders: Razorpay Payment Link events
CREATE TABLE billing_orders (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID,
  payment_link_id     TEXT NOT NULL UNIQUE,
  amount              INT NOT NULL,
  currency            TEXT NOT NULL DEFAULT 'INR',
  status              TEXT NOT NULL DEFAULT 'created',
  razorpay_event_id   TEXT UNIQUE,
  reference_id        TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- subscriptions: plan entitlements
CREATE TABLE subscriptions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL UNIQUE,
  plan        TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'agency')),
  valid_until TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### D. Shipped Phase 2 API Routes
| Route | Purpose |
|---|---|
| `src/app/api/auth/callback/route.ts` | `GET /api/auth/callback` — PKCE code exchange + open-redirect guard |
| `src/app/api/auth/session/route.ts` | `GET / DELETE /api/auth/session` — user, workspaces & subscription status |
| `src/app/api/workspaces/route.ts` | `GET / POST /api/workspaces` — multi-tenant workspace listing & creation |
| `src/app/api/keys/route.ts` | `GET / POST / DELETE /api/keys` — hashed `zc_live_*` CLI/MCP API keys |
| `src/app/api/billing/create-link/route.ts` | `GET / POST /api/billing/create-link` — Razorpay Payment Links + active plan |
| `src/app/api/billing/verify/route.ts` | `GET /api/billing/verify` — Razorpay redirect callback signature verification |
| `src/app/api/billing/orders/route.ts` | `GET /api/billing/orders` — user/workspace payment history ledger |
| `src/app/api/webhooks/razorpay/route.ts` | `POST /api/webhooks/razorpay` — raw-body HMAC webhook + `500` on DB error |
| `src/app/api/media/images/route.ts` | `GET /api/media/images?query=...` — authenticated Scrapingdog `/google_images` |
| `src/app/api/media/videos/route.ts` | `GET /api/media/videos?query=...` — authenticated Scrapingdog `/google_videos` |
| `src/app/api/studio/scrape/route.ts` | `GET /api/studio/scrape?url=...` — authenticated + SSRF-guarded multi-format `/scrape` |
| `src/app/api/export/route.ts` | `GET / POST /api/export` — tenant-safe JSON, CSV, Markdown & `pdf-spec` exports |
| `src/app/api/prompts/route.ts` | `GET / POST /api/prompts` — Cursor `.mdc`, Claude Code & Antigravity MCP JSON |
| `src/app/api/monitors/route.ts` | `GET / POST /api/monitors` — recurring GEO monitor management |
| `src/app/api/cron/monitors/route.ts` | `GET / POST /api/cron/monitors` — `CRON_SECRET`-gated scheduler + cache cleanup |
| `src/app/api/health/route.ts` | `GET /api/health` — live Supabase/Scrapingdog/Razorpay readiness check |

### E. Modular Backend Source Folders
| Folder | Purpose |
|---|---|
| `src/lib/supabase/` | Admin (`service_role`), browser (RLS anon), `@supabase/ssr` cookie clients & generated `database.types.ts` |
| `src/lib/storage/` | Deep repositories (`cache-telemetry`, `billing-store`, `audits-monitors`, `keys-workspaces`, fallback `memory-store`) |
| `src/lib/security/` | Auth/API-key seam (`auth.ts`), SSRF DNS guard (`url-guard.ts`), Postgres rate limiter (`rate-limit.ts`), tenant resolver |
| `src/lib/export/` | Export engine: JSON, CSV, Markdown, PDF layout spec (`jsPDF` client-ready) |
| `src/lib/prompts/` | Agent Handoff Prompt Builder (Cursor `.mdc`, Claude Code `CLAUDE.md`, MCP JSON) |
| `src/lib/billing/` | Razorpay Payment Links, raw-body webhook processor & signature verification |
| `supabase/migrations/` | Applied Postgres migrations `0001` through `0005` |
| `docs/` | PRD, RND, GTM monetization docs |

### F. Razorpay Webhook Route Architecture (`src/app/api/webhooks/razorpay/route.ts`)
```typescript
// CRITICAL: read raw body FIRST (before any JSON.parse)
export async function POST(req: Request) {
  const rawBody = await req.text();  // ← MUST be first line
  const signature = req.headers.get('x-razorpay-signature') ?? '';
  // HMAC SHA-256 verification using RAZORPAY_WEBHOOK_SECRET
  // ...timingSafeEqual verification...
  const event = JSON.parse(rawBody);
  // Handle payment_link.paid → update subscriptions + billing_orders
  // Handle payment_link.cancelled / payment_link.expired
  return new Response('OK', { status: 200 });
}
```

> **Why `req.text()` must come first:** `req.json()` alters body key ordering / whitespace, breaking the HMAC SHA-256 signature comparison. This is a critical Next.js App Router pitfall.

### G. PDF Export Architecture (`src/lib/export/pdfExport.ts`)
* Use **`jsPDF`** (client-side, zero Vercel bundle size impact).
* Generates PDF with: audit matrix table, 6-signal scores, before/after flip, patch recommendations.
* Alternative: `@react-pdf/renderer` for server-side rendering in V2 (email delivery use case).
* **Never** use `puppeteer` or `puppeteer-core` on Vercel serverless routes — full Puppeteer exceeds Vercel's **250 MB** uncompressed function limit.

---

## 5. Scrapingdog Studio JSON/Media Preview Architecture (Phase 2)

```
User clicks "Studio" tab
  → Client requests /api/studio/scrape?url={targetUrl}&formats=html,markdown,links,images,summary
  → Server calls Scrapingdog /scrape with formats=html,markdown,links,images,summary
  → Returns JSON object { html, markdown, links[], images[], summary }
  → Client renders:
      Tab 1: JSON Tree (collapsible, copy-to-clipboard)
      Tab 2: HTML Preview (sandboxed iframe or syntax highlight)
      Tab 3: Markdown Preview (react-markdown)
      Tab 4: Image Gallery (lazy-load thumbnails)
      Tab 5: Links Table

  → Separately, "Media Search" tab:
      /api/media/images?query={query}  → Scrapingdog /google_images (10 cr)
      /api/media/videos?query={query}  → Scrapingdog /google_videos (5 cr)
```
