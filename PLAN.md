# ZeroCite Unified Execution Plan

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

## 🚀 PHASE 2 — V1 CLOUD SAAS (M7–M10 — BACKEND COMPLETE, FRONTEND UI NEXT)

> **Stack:** Next.js (Vercel) + Supabase Postgres + Razorpay Payment Links + Scrapingdog Studio
> **Constraint:** Zero `better-sqlite3`, zero raw `puppeteer` on Vercel. PDF export spec is client-side ready (`jsPDF` UI pending). Webhook body reads `await req.text()` before HMAC verification.

## M7 · Supabase Migration & Vercel Backend Readiness ✅ *(Backend Complete; Vercel Deploy Next)*
* **Scope:**
  * Applied migration `0001_init_zerocite.sql` (`init_zerocite`) via Supabase MCP on project `aebysbidihkrwfsclhnc` (org: `citeDiff`, region: `ap-northeast-2`) with strict RLS on all 6 tables (`cache_entries`, `credit_audit_log`, `audit_runs`, `billing_orders`, `subscriptions`, `scheduled_monitors`).
  * Implemented `src/lib/supabase/` (`server.ts`, `browser.ts`, `database.types.ts`) and replaced all `better-sqlite3` persistence in `src/lib/db.ts` with Supabase Postgres + zero-crash in-memory fallback.
  * Uninstalled `better-sqlite3` & `@types/better-sqlite3`, removed `serverExternalPackages` from `next.config.ts`, and added `vercel.json` (`maxDuration: 60`).
  * *Remaining:* Paste `SUPABASE_SERVICE_ROLE_KEY` in Vercel/local env & connect repo to Vercel.

## M8 · Scrapingdog Studio Media APIs & Multi-Format Exporter ✅ *(Backend Complete; Studio UI Next)*
* **Scope:**
  * Implemented `src/lib/scrapingdog/studio.ts` + routes `/api/studio/scrape`, `/api/media/images` (`10 cr`), `/api/media/videos` (`5 cr`).
  * Implemented `src/lib/export/` + route `/api/export` supporting `json`, `csv`, `markdown`, and `pdf-spec` downloads.

## M9 · Agent Handoff Prompt Builder ✅ *(Backend Complete; Copy UI Next)*
* **Scope:**
  * Implemented `src/lib/prompts/builders.ts` + route `/api/prompts` generating Cursor `.mdc`, Claude Code `CLAUDE.md`, and Antigravity MCP JSON payloads.

## M10 · Razorpay Payment Links, Webhook Billing & Monitors ✅ *(Backend Complete; Checkout UI Next)*
* **Scope:**
  * Implemented `src/lib/billing/` + `/api/billing/create-link`, `/api/webhooks/razorpay` (raw body `await req.text()` HMAC SHA-256 + idempotent Supabase updates), and `/api/monitors` (`scheduled_monitors`).
  * *Remaining:* Configure `RAZORPAY_*` keys + Pricing/Checkout UI + Supabase Auth.

---

## Phase 2 Scaling Roadmap (Post-M10)

| Phase | Feature | Timeline |
|---|---|---|
| V1.1 | Scheduled GEO monitoring (cron-based audit runs, email diff alerts) | Month 2 |
| V1.2 | Multi-client batch audit export (Agency tier) | Month 2–3 |
| V2.0 | ZeroCite CLI (`npx zerocite audit "query" --domain=example.com`) | Month 3–4 |
| V2.1 | ZeroCite MCP Server (`/mcp/audit` tool for Cursor / Claude Code / Antigravity) | Month 4–5 |
| V3.0 | Migrate Supabase region from `ap-northeast-2` to `ap-south-1` (Mumbai) for India latency | Month 5+ |
