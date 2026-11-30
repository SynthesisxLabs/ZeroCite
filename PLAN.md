# CiteDiff Unified Execution Plan

Sequential, single-owner build plan engineered for maximum stability, zero wasted credits, and verifiable milestones. **Rule: never start the next milestone until the current milestone's verification gate passes.**

---

## ✅ PHASE 1 — HACKATHON MVP (M0–M6, COMPLETE)

## M0 · Repository & Runtime Bootstrap ✅
* **Scope:** Install runtime dependencies, configure `serverExternalPackages: ['better-sqlite3']` in `next.config.ts`, verify `.gitignore` ignores `.env.local` and SQLite DB files.
* **Verification Gate:** `npx tsc --noEmit && npm run build` passes cleanly; `git status` shows zero secrets.
* **Commit:** `chore: scaffold Next.js TypeScript Tailwind SQLite runtime`

## M1 · Credit-Safe Scrapingdog Client + `/account` HUD ✅
* **Scope:**
  * `src/lib/db.ts`: SQLite initialization (`cache_entries`, `credit_audit_log`).
  * `src/lib/scrapingdog/`: central `callScrapingdog()` wrapper with SHA-256 cache lookup, `429` exponential backoff, concurrency semaphore (max `3`), `55s` timeout, `dynamic=false` guard, and `type=profile` (`50–100 cr`) blocklist.
  * `/api/account` & `/api/telemetry` route handlers (computing `remainingCredits = requestLimit - requestUsed` and stripping `apiKey`/`email`/`username`).
* **Commit:** `feat: add SQLite-cached Scrapingdog client and telemetry routes`

## M2 · 4-Surface Collector & Verified Parsers ✅
* **Scope:**
  * `src/lib/parsers.ts`: resilient Zod/typed parsers for `/google`, `/google/ai_overview`, `/google/ai_mode`, `/chatgpt`.
  * `/api/audit` route supporting `mode: "cached" | "live"`.
* **Commit:** `feat: implement 4-surface search, AI Mode, and ChatGPT collectors`

## M3 · GEO Engine, Rival Battle, Product Mode & Unit Tests ✅
* **Scope:**
  * `src/lib/geo/`: domain normalizer, 4-surface overlap matrix, Rival Battle, Product Visibility, 6-signal Markdown scorer, Before/After flip simulator, `FAQPage`/`Product` JSON-LD patch generator.
  * `tests/geo-engine.test.ts`: 22/22 unit tests passing.
* **Commit:** `feat: add 6-signal passage diff, rival battle, and JSON-LD patcher`

## M4 · High-Craft Editorial Dashboard & Telemetry Drawer ✅
* **Scope:** Clean Linear/Perplexity-inspired UI with 4-tab dashboard, API Inspector drawer.
* **Commit:** `feat: build CiteDiff editorial UI and live API inspector drawer`

## M5 · Curated Demo Snapshots & Offline Verification ✅
* **Scope:** `scripts/seed-demo.ts` captures live responses for all 3 stage presets into `data/demo-snapshots.json`.
* **Commit:** `chore: seed offline-safe demo snapshots for stage presets`

## M6 · Submission Polish, Pitch Deck & Final Push ✅
* **Scope:** Finalize `README.md`, polish `PITCH.md`, push to `main`, submit.
* **Status:** PR #1 open on GitHub (`feat/citediff-geo-workbench` → `main`).

---

## 🚀 PHASE 2 — V1 CLOUD SAAS (M7–M10, PLANNED)

> **Stack:** Next.js (Vercel) + Supabase Postgres + Razorpay Payment Links + Scrapingdog Studio
> **Constraint:** No `better-sqlite3`, no raw `puppeteer` on Vercel. PDF export is client-side (`jsPDF`). Webhook body must be `await req.text()` before HMAC verification.

## M7 · Supabase Migration & Vercel Deployment
* **Scope:**
  * Create migration file `supabase/migrations/0001_init_citediff.sql` with DDL for `cache_entries`, `credit_audit_log`, `audit_runs`, `billing_orders`, `subscriptions`.
  * Run `supabase migration apply` on project `aebysbidihkrwfsclhnc` (org: `citeDiff`, region: `ap-northeast-2`).
  * Create `src/lib/supabase/server.ts` (service role client, `Supavisor:6543`) and `src/lib/supabase/browser.ts` (anon key client for RLS).
  * Replace `src/lib/db.ts` SQLite calls with Supabase Postgres queries.
  * Remove `better-sqlite3` from Vercel bundle; update `next.config.ts`.
  * Add `vercel.json` with `maxDuration: 60` for `/api/audit` route.
  * Deploy to Vercel; verify `npm run build` passes on Vercel environment.
* **Verification Gate:** Live Vercel URL returns audit data persisted to Supabase; `Cached Demo` mode still works from `data/demo-snapshots.json`; `npx tsc --noEmit && npx vitest run` green.
* **New Env Vars:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
* **Commit:** `feat(m7): migrate SQLite to Supabase Postgres and deploy to Vercel`

## M8 · Scrapingdog Studio JSON/Media Preview + Multi-Format Export
* **Scope:**
  * `src/app/api/studio/scrape/route.ts` — calls `/scrape?formats=html,markdown,links,images,summary` and returns JSON.
  * `src/app/api/media/images/route.ts` — proxies `/google_images` (10 cr/call).
  * `src/app/api/media/videos/route.ts` — proxies `/google_videos` (5 cr/call).
  * Studio panel UI: JSON tree (collapsible), HTML preview tab, Markdown preview, Image gallery, Links table, Video cards.
  * `src/lib/export/jsonExport.ts` — full audit JSON download.
  * `src/lib/export/csvExport.ts` — flat tabular matrix CSV.
  * `src/lib/export/markdownExport.ts` — existing audit `.md` report as file download.
  * `src/lib/export/pdfExport.ts` — client-side `jsPDF` PDF generation (zero Vercel bundle impact).
  * Export buttons: `⬇ JSON`, `⬇ CSV`, `⬇ Markdown`, `⬇ PDF` in dashboard header.
* **Verification Gate:** All 4 export formats generate and download cleanly in browser; Studio tabs render without errors; `npm run build` passes on Vercel.
* **Commit:** `feat(m8): add Scrapingdog Studio preview panel and multi-format PDF/JSON/CSV export`

## M9 · Agent Handoff Prompt Builder (Cursor / Claude Code / Antigravity)
* **Scope:**
  * `src/lib/prompts/cursorRuleBuilder.ts` — generates `.mdc` rule content block from audit result.
  * `src/lib/prompts/claudeCodeBuilder.ts` — generates `CLAUDE.md`-compatible Markdown system prompt.
  * `src/lib/prompts/mcpPayloadBuilder.ts` — generates structured MCP JSON payload for `citediff_audit` tool.
  * UI: "Copy for Cursor", "Copy for Claude Code", "Copy for Antigravity" 1-click clipboard buttons in Patch panel.
  * Prompt includes: query, target domain, missing signals, ranked patch recommendations, JSON-LD snippet.
* **Verification Gate:** Each prompt format copies to clipboard; Cursor `.mdc` format validates against Cursor rules documentation; Claude Code format compiles with `CLAUDE.md` conventions.
* **Commit:** `feat(m9): add 1-click agent handoff prompt builder for Cursor, Claude Code, and Antigravity`

## M10 · Razorpay Payment Links & Webhook Billing
* **Scope:**
  * `src/app/api/billing/create-link/route.ts` — `POST /api/billing/create-link` with `amount`, `currency: "INR"`, `customer`, `callback_url`, `callback_method: "get"`, `reference_id`.
  * `src/app/api/webhooks/razorpay/route.ts` — `await req.text()` FIRST → HMAC SHA-256 verification → handle `payment_link.paid` / `payment_link.cancelled` / `payment_link.expired` → idempotent `billing_orders` upsert → grant entitlement in `subscriptions`.
  * Pricing UI: Free / Pro (`₹1,999/mo`, `amount: 199900`) / Agency (`₹7,999/mo`, `amount: 799900`) pricing cards.
  * Plan entitlement gates: Pro = unlimited live audits, Agency = multi-client batch exports.
  * Configure Razorpay webhook URL in Razorpay Dashboard.
* **Verification Gate:** Test mode checkout creates Payment Link; webhook receives `payment_link.paid` with valid HMAC; subscription plan updates in Supabase; double-event replay is idempotent.
* **New Env Vars:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
* **Commit:** `feat(m10): add Razorpay Payment Links checkout and HMAC-verified webhook billing`

---

## Phase 2 Scaling Roadmap (Post-M10)

| Phase | Feature | Timeline |
|---|---|---|
| V1.1 | Scheduled GEO monitoring (cron-based audit runs, email diff alerts) | Month 2 |
| V1.2 | Multi-client batch audit export (Agency tier) | Month 2–3 |
| V2.0 | CiteDiff CLI (`npx citediff audit "query" --domain=example.com`) | Month 3–4 |
| V2.1 | CiteDiff MCP Server (`/mcp/audit` tool for Cursor / Claude Code / Antigravity) | Month 4–5 |
| V3.0 | Migrate Supabase region from `ap-northeast-2` to `ap-south-1` (Mumbai) for India latency | Month 5+ |
