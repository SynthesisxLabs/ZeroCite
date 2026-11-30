# CiteDiff Unified Execution Plan (Nov 30, 11:30 AM – Dec 1, 11:00 AM)

Sequential, single-owner build plan engineered for maximum stability, zero wasted credits, and verifiable milestones. **Rule: never start the next milestone until the current milestone's verification gate passes.**

---

## M0 · Repository & Runtime Bootstrap (`11:30 AM – 12:15 PM`)
* **Scope:** Because `README.md`, `AGENTS.md`, and `.gitignore` already exist, install runtime dependencies directly (`npm init -y && npm install next@latest react@latest react-dom@latest better-sqlite3 zod lucide-react && npm install -D typescript @types/node @types/react @types/react-dom @types/better-sqlite3 tailwindcss @tailwindcss/postcss eslint eslint-config-next tsx vitest`) or scaffold into a temp folder and merge configs without overwriting docs. Configure `serverExternalPackages: ['better-sqlite3']` in `next.config.ts` and verify `.gitignore` ignores `.env.local` and SQLite DB files.
* **Verification Gate:** `npx tsc --noEmit && npm run build` passes cleanly; `git status` shows zero secrets.
* **Commit:** `chore: scaffold Next.js TypeScript Tailwind SQLite runtime`

## M1 · Credit-Safe Scrapingdog Client + `/account` HUD (`12:15 PM – 1:45 PM`)
* **Scope:**
  * `src/lib/db.ts`: SQLite initialization (`cache_entries`, `credit_audit_log`).
  * `src/lib/scrapingdog/`: central `callScrapingdog()` wrapper with SHA-256 cache lookup, `429` exponential backoff, concurrency semaphore (max `3`), `55s` timeout, `dynamic=false` guard, and `type=profile` (`50–100 cr`) blocklist.
  * `/api/account` & `/api/telemetry` route handlers (computing `remainingCredits = requestLimit - requestUsed` and stripping `apiKey`/`email`/`username`).
* **Verification Gate:** Hit `/api/account` locally with `.env.local` key and verify sanitized live remaining credits JSON (`apiKey` omitted); repeat call hits `15s` cache.
* **Commit:** `feat: add SQLite-cached Scrapingdog client and telemetry routes`

## M2 · 4-Surface Collector & Verified Parsers (`1:45 PM – 4:15 PM`)
* **Scope:**
  * `src/lib/parsers.ts`: resilient Zod/typed parsers for `/google` (`organic_results`, `discussion_and_forums`, `peopleAlsoAsk`/`people_also_ask`, `inline_shopping`, `ai_overview`), immediate `<2m` `/google/ai_overview` TTL resolver, `/google/ai_mode` (`text_blocks`, `references`, `shopping_results`), and `/chatgpt` (`conversation`).
  * `/api/audit` route supporting `mode: "cached" | "live"`.
* **Verification Gate:** Run **1 live audit** via `curl` on `"best payment gateway for Indian startups"` and confirm SQLite persists responses (`~32–37 cr` first call, `0 cr` on repeat).
* **Floor Check-In (~4:30 PM):** Demo live `ai_mode` hidden references, `2-min` `ai_overview` resolver, and `/account` telemetry to Scrapingdog mentors.
* **Commit:** `feat: implement 4-surface search, AI Mode, and ChatGPT collectors`

## M3 · GEO Engine, Rival Battle, Product Mode & Unit Tests (`4:30 PM – 8:30 PM`)
* **Scope:**
  * `src/lib/geo/`: domain normalizer, 4-surface overlap matrix, Rival Battle (`domainA vs domainB`), Product Visibility (`shopping_results` + `inline_shopping`), `/scrape?dynamic=false&formats=markdown` on top 2 URLs, 6-signal Markdown scorer, Before/After flip simulator, and `FAQPage`/`Product` JSON-LD patch generator.
  * `tests/geo-engine.test.ts`: comprehensive unit tests covering missing `ai_overview`, empty ChatGPT links, `discussion_and_forums` hijackers, and 6-signal diff outputs.
* **Verification Gate:** `npx vitest run && npx tsc --noEmit` passes 100%.
* **Commit:** `feat: add 6-signal passage diff, rival battle, and JSON-LD patcher`

## M4 · High-Craft Editorial Dashboard & Telemetry Drawer (`8:30 PM – 1:30 AM Dec 1`)
* **Scope:**
  * Clean Linear/Perplexity-inspired UI:
    * Top Control Bar (Query, Target Domain, Competitor Domain, Country `in`/`us`, Preset Pills, `Cached Demo / Live Run` toggle, live `/account` Credits Pill)
    * **Tab 1:** 4-Surface Divergence Matrix + Paradox Callout + Community Hijackers (`discussion_and_forums`) + `peopleAlsoAsk` Gaps
    * **Tab 2:** Rival Battle Scorecard + Product/Seller AI Visibility Strip
    * **Tab 3:** Passage Diff Inspector + Before (`X/6`) → After (`6/6`) Flip Simulator + 1-Click Copy Patch + Export Audit Markdown
    * **Drawer:** Live Scrapingdog API Inspector & Credit Audit Log
* **Verification Gate:** `npm run build` succeeds; manual click-through across presets + error states passes with zero console errors.
* **Commit:** `feat: build CiteDiff editorial UI and live API inspector drawer`

## M5 · Curated Demo Snapshots & Offline Verification (`1:30 AM – 4:00 AM`)
* **Scope:**
  * Implement `scripts/seed-demo.ts` and capture live verified responses for all 3 stage presets (`"best payment gateway for Indian startups"`, `"best whey protein under 3000 in India"`, `"best web scraping API for AI agents"`) into `data/demo-snapshots.json` (scrubbed of any secrets).
  * Disconnect Wi-Fi and verify full 3-preset walkthrough runs smoothly in `Cached Demo` mode.
* **Verification Gate:** Offline walkthrough + `npx vitest run && npm run build` pass.
* **Commit:** `chore: seed offline-safe demo snapshots for stage presets`

## M6 · Submission Polish, Pitch Deck & Final Push (`6:00 AM – 10:30 AM`)
* **Scope:**
  * Finalize `README.md` screenshots, verified credit numbers, and AI-tools disclosure; polish `PITCH.md`; record 60s backup demo video; rehearse 3-minute stage pitch 3x.
  * Fresh-clone verification (`cp .env.example .env.local`, `npm install`, `npm run build`, `npm test`) before `10:30 AM`.
* **Submission Gate (`< 11:00 AM`):** Push clean `main` to `https://github.com/SynthesisxLabs/CiteDiff.git` and submit repo URL + pitch deck.
