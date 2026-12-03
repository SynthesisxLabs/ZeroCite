# AGENTS.md — AI Engineering Contract for `SynthesisxLabs/CiteDiff`

Read this contract before creating or editing any file in this repository.

## 1. Security & Secret Hygiene
* Read `SCRAPINGDOG_API_KEY` strictly on the server via `process.env.SCRAPINGDOG_API_KEY`.
* NEVER import or reference `SCRAPINGDOG_API_KEY` inside Client Components (`"use client"`), `NEXT_PUBLIC_*` variables, logs, error payloads, or `data/demo-snapshots.json`.
* `SUPABASE_SERVICE_ROLE_KEY` — server-only; bypasses Supabase RLS; NEVER `NEXT_PUBLIC_*`. Used in `src/lib/supabase/server.ts` only.
* `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` — safe for browser SDK (respects RLS); can be `NEXT_PUBLIC_*`.
* `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` — all server-only; NEVER `NEXT_PUBLIC_*`; never logged.
* Verify `.gitignore` excludes `.env.local`, `.env*.local`, and `data/*.sqlite*`.

## 2. Scrapingdog Credit & Reliability Rules
* ALL outbound Scrapingdog calls MUST go through `src/lib/scrapingdog/` (never scatter raw `fetch("https://api.scrapingdog.com/...")` across components or routes).
* Always default `/scrape` to `dynamic=false&formats=markdown` (`1 credit`); escalate once to `dynamic=true` (`5 credits`) ONLY if returned Markdown length `< 400` chars.
* For Scrapingdog Studio multi-format mode (Phase 2), use `formats=html,markdown,links,images,summary` — returns a **JSON object** (not raw text).
* `/google_images` costs **10 credits/call**. `/google_videos` costs **5 credits/call**. Gate these behind Studio tab (never auto-call on audit).
* NEVER call `https://api.scrapingdog.com/profile/` with `type=profile` (`50–100 credits/call`).
* If `/google` returns `ai_overview.scrapingdog_link`, call `GET /google/ai_overview` immediately in the same request lifecycle (**strict 2-minute expiration**).
* Cache HTTP `200` responses by SHA-256 `(endpoint + sorted params)`. NEVER cache HTTP `4xx/5xx` responses or incomplete `202` queued responses.
* Cap concurrent requests (max `3`) with exponential backoff on HTTP `429` and a `55s` timeout.
* Follow verified specs in `docs/PRD.md` and `docs/RND.md`.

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
* **`GET /scrape?formats=html,markdown,links,images,summary`** (Studio mode):
  * Returns a JSON object `{ html, markdown, links[], images[], summary }`. Use `await res.json()`.
* **`GET /google_images`**: Returns `{ images_results[] }` with `title`, `image`, `source`, `original`, `link`, `original_height`, `original_width`, `original_size`, `know_more_link`, `rank`, `is_product`, `is_licensable`, `is_video`. **Cost: 10 credits/call.**
* **`GET /google_videos`**: Returns video items `{ title, link, thumbnail, duration }`. **Cost: 5 credits/call.**
* **`GET /account`**:
  * Raw upstream JSON includes **`apiKey`**, **`email`**, and **`username`**, and omits `remainingCredits`. ALWAYS compute `remainingCredits = requestLimit - requestUsed` on the server and whitelist only safe numeric/plan fields before returning to any route/UI.

## 4. Vercel Deployment Rules (Phase 2 — CRITICAL)
* **NEVER include `better-sqlite3` or `node:sqlite` in any file imported by Vercel serverless functions** — both fail on Vercel (read-only bundle, ephemeral `/tmp`, no native `.node` compilation).
* **NEVER use raw `puppeteer` in any Vercel API route** — full Puppeteer binary exceeds Vercel's **250 MB** uncompressed function bundle limit.
* **PDF export MUST be client-side** using `jsPDF` or `window.print()` / `@media print` CSS — zero serverless bundle impact.
* Set `maxDuration: 60` in `vercel.json` for `/api/audit` route (default 10s hobby timeout is too short for 4-surface live audits).
* Supabase connection in Vercel serverless functions MUST use **Supavisor transaction pooler** (`port 6543`, `?pgbouncer=true`), NOT the direct `port 5432` connection (direct connections exhaust the connection limit under serverless concurrency).

## 5. Razorpay Webhook Critical Rule
* The `POST /api/webhooks/razorpay` route handler MUST call `await req.text()` **BEFORE** any `JSON.parse()` or `req.json()` call.
* Verify `x-razorpay-signature` header using HMAC SHA-256 (`RAZORPAY_WEBHOOK_SECRET`) with `crypto.timingSafeEqual`.
* `Payment Link` amount is in **paise** (smallest INR unit): ₹1,999 = `199900`; ₹7,999 = `799900`.
* When `callback_url` is set, `callback_method` MUST be `"get"` (Razorpay requirement).
* Store `razorpay_event_id` as UNIQUE in `billing_orders` for idempotent replay protection.

## 6. Supabase Rules
* Use `SUPABASE_SERVICE_ROLE_KEY` ONLY in `src/lib/supabase/server.ts`. This key bypasses RLS — do not use it for any client-initiated queries.
* Use `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key) for browser SDK calls that respect Row Level Security.
* Always use Supavisor transaction pooler URL for serverless routes; direct DB host for Supabase CLI migrations only.
* Active project: `aebysbidihkrwfsclhnc` (org: `citeDiff`, region: `ap-northeast-2`, Postgres 17, status: `ACTIVE_HEALTHY`).

## 7. Runtime & Verification Gate
* Before finishing any milestone in `PLAN.md`, run:
  ```bash
  npx tsc --noEmit && npx vitest run && npm run build
  ```
* All 28 Vitest tests must remain green after any change.
* Zero SQLite dependencies (`better-sqlite3` removed cleanly; Supabase Postgres + `@supabase/ssr` Auth + zero-DB memory fallback via `src/lib/db.ts`, `src/lib/storage/`, and `src/lib/supabase/`).
* Global serverless rate limiting uses Postgres `check_rate_limit` RPC (`src/lib/security/rate-limit.ts`), SSRF protection validates IPs + DNS (`src/lib/security/url-guard.ts`), and free-tier cached limits enforce `5/mo` via `consume_cached_audit_quota`.
* `git push` only when explicitly instructed by the user.

## 8. Doc-Only Change Rule
* When updating `.md` files, `PLAN.md`, `PITCH.md`, `ARCHITECTURE.md`, `docs/PRD.md`, `docs/RND.md`, `AGENTS.md`, `README.md`, or scaffolding `.gitkeep` placeholder folders/SQL migration blueprints — do NOT modify any existing `src/**/*.ts`, `src/**/*.tsx`, `package.json`, `vitest.config.mts`, or test files.

<!-- boardui:rules:start -->
# BoardUI design rules

This project uses BoardUI (React + Tailwind CSS v4, source-owned components under `components/`). These rules always apply when writing UI code. MCP tools are on demand; these rules are not optional context.

## Components first

- Before hand-building any UI element, check for an installed BoardUI component under `components/base/` and `components/application/`, and prefer it.
- Missing a component? Install it (BoardUI MCP `install_components`, or `npx boardui@latest add <name>`) instead of writing a lookalike.
- Import through the `@/` alias, e.g. `import { Button } from "@/components/base/buttons/button"`.

## Color: semantic tokens only

- Never use raw palette classes (`text-gray-500`, `bg-white`, `border-neutral-200`) or hex/oklch literals. Every color rides a BoardUI semantic token, which also makes dark mode automatic.
- Text: `text-text-primary`, `text-text-secondary`, `text-text-tertiary`, `text-text-placeholder`, errors `text-text-error-primary`.
- Surfaces: `bg-background-primary-default`, `bg-background-secondary-default` / `-hover`, `bg-background-tertiary-default`, page ground `bg-background-full`.
- Borders: `border-border-button-default` / `-hover`, hairlines `border-separator-border`, tables `border-border-table`, errors `border-border-error-default`.
- Icons: `text-foreground-icon-primary` through `text-foreground-icon-quaternary`.
- Charts: the `chart-1` … `chart-5` tokens (plus `-active` variants). CTAs and selection states: the `accent-50` … `accent-950` ramp.
- Dark mode flips tokens via the `.dark` class on `<html>`. Do not write `dark:` overrides with raw colors; if a token pair looks wrong in dark mode, pick a different token, not a literal.

## Typography: composite utilities only

- Use BoardUI's composite type utilities: `text-title-1-medium`, `text-title-2-medium`, `text-title-3-semibold`, `text-headline-medium`, `text-body-medium`, `text-body-regular`, `text-body-2-*`, `text-caption-1-semibold`, and friends. Each sets size, weight, line-height, and letter-spacing together.
- Never rebuild type by stacking `text-sm font-medium leading-5`; if a style seems missing, look in `styles/typography.css` before inventing one.

## Spacing and shape

- Stay on Tailwind's spacing scale (`gap-2`, `p-4`, `mt-6`); prefer flex/grid `gap` over per-child margins. Arbitrary values (`p-[13px]`) only when matching an existing BoardUI component exactly.
- Cards and panels: `rounded-3xl` with `border-border-button-default`. Inputs and menu rows: `rounded-md` to `rounded-xl`. Pills: `rounded-full`.

## Mechanics

- Direction: wrap the app (or a mixed-language region) in `DirectionProvider` from `@/components/foundations/direction/direction`, with an explicit BCP 47 `locale` (`ar`, `he`, `en-US`, `zh-CN`). Set matching `lang` and `dir` on `<html>` for full-app RTL. CSS `dir` alone does not configure React Aria keyboard navigation or portal placement. Use `useDirection()` for custom interactions and put its value on custom portal roots.
- Use logical styles: `ms`/`me`, `ps`/`pe`, `start`/`end`, `text-start`/`text-end`, `border-s`/`border-e`, `rounded-s`/`rounded-e`, and inline logical CSS properties. Mirror navigation/disclosure glyphs and horizontal drawer motion in RTL. Preserve physical coordinates for measured geometry, charts, canvas, and decorative art. Keep code, OTP digits, email addresses and URLs in explicit LTR regions; isolate mixed text with `<bdi>` or `dir="auto"`. Translating labels and formatting application data is separate from layout direction. See https://www.boardui.com/rtl.

- Internal vertical scroll regions must soften the top edge with a progressive blur and surface fade once scrolled, rather than sharply clipping content. Keep headers outside the scroll region. Use a stationary, `pointer-events-none`, `aria-hidden` overlay in a relative wrapper: a 24px masked 1px backdrop blur, a 16px masked 4px backdrop blur, and a gradient from the enclosing semantic surface token to transparent. Ramp each layer's opacity from 0 to 1 over the first 24px of scrolling; keep it invisible at scrollTop 0. Apply opacity to the individual layers, never the overlay parent (a translucent parent creates a backdrop root and can break blur at normal browser zoom). Verify top/reset, overflow, light/dark mode, and 100% zoom; preserve keyboard scrolling and do not blur the whole content area. The `scroll-fade` registry item ships this recipe as `ScrollFade` + `useScrollFade` (`@/components/foundations/scroll-fade/scroll-fade`); reuse it rather than rebuilding the layers.

- Merge classes with `cx()` from `@/utils/cx` (tailwind-merge aware of BoardUI's composite text styles). No string concatenation, no plain `clsx`.
- Icons come from `@remixicon/react`, passed as component references (`leadingIcon={RiAddLine}`), not rendered elements.
- Form components build on `react-aria-components`; extend the installed BoardUI form components rather than raw `<input>`/`<select>`.
- Focus states: `outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring`.

When unsure about a token, a component's API, or working example code, ask the BoardUI MCP server: `get_theme`, `get_component`, `get_usage_examples`.
<!-- boardui:rules:end -->
