# CiteDiff — Open-Source GEO Citation Debugger & AI-Search Attribution Workbench

> Built for the **Build With Web Data Hackathon** (JECRC University × Scrapingdog × TechEve · Nov 30 – Dec 1, 2026)  
> **Track:** Search & Market Insights · **Team:** `L0QIX` · **License:** MIT

**CiteDiff** solves a critical 2026 search visibility gap: **why pages ranking #1 organically on Google still receive zero citations inside Google AI Overviews, Google AI Mode, and ChatGPT**—and produces the exact structural Markdown + JSON-LD patch needed to flip the AI citation.

Independent cross-engine GEO research (*Profound*, *Ahrefs*, *Josh Blyskal*, *5WPR AI Citation Index*) shows only **11.0%** of ChatGPT-cited domains overlap with Perplexity, Google AI Overview citations matching Google's organic Top 10 dropped from **76.1% (mid-2025) to ~38% (early 2026)**, and classic SEO metrics explain only **4%–7%** of AI citation variance. Traditional SEO rank checkers stop at blue links; **CiteDiff debugs AI passage attribution.**

---

## Key Capabilities
1. **4-Surface Divergence Matrix:** Queries Google Organic (`/google`), Google AI Overview (`/google/ai_overview`), Google AI Mode (`/google/ai_mode` including hidden reference extraction), and ChatGPT (`/chatgpt`) in one unified scorecard.
2. **Community Consensus Hijacker Detection:** Parses `discussion_and_forums` (Reddit/Quora) and `peopleAlsoAsk` from Google SERP to reveal when forum consensus out-cites official brand docs.
3. **Rival Citation Battle (`Your Domain vs Rival`):** Compares AI-search share-of-voice head-to-head and highlights every engine where a lower-ranking competitor stole your citation.
4. **Product & Seller AI Visibility Mode:** Parses `shopping_results` inside `/google/ai_mode` and `inline_shopping` inside `/google` to diagnose missing `Product` / `Offer` / `AggregateRating` structured signals.
5. **6-Signal Passage Diff & Before/After Simulator:** Scrapes only the top Organic-Winner (AI-skipped) and AI-Winner URLs (`1 credit` each via `/scrape?dynamic=false&formats=markdown`), scores 6 deterministic GEO factors, simulates `Before (X/6) → After (6/6)`, and outputs a 1-click Markdown + JSON-LD patch.
6. **Credit-Safe Architecture & Telemetry HUD:** Server-only API key, deterministic SHA-256 SQLite caching, `429` concurrency semaphore, immediate `<2 min` `ai_overview` TTL resolution, offline `Cached Demo` mode, and live `/account` credit HUD.

**Planned V1 Cloud SaaS Features (Phase 2):**
7. **Scrapingdog Studio:** JSON tree preview, HTML/Markdown split view, Image gallery (`/google_images`, 10cr), Video cards (`/google_videos`, 5cr), multi-format `/scrape` preview.
8. **Multi-Format Export:** JSON, CSV, Markdown, and client-side PDF (via `jsPDF`) — Vercel-safe, zero bundle overhead.
9. **1-Click Agent Handoff:** Copy-to-Cursor (`.mdc` rule), Copy-to-Claude-Code (`CLAUDE.md` block), Copy-to-Antigravity MCP JSON payload — containing full GEO diagnostic + patch.
10. **Razorpay Billing:** Free / Pro (₹1,999/mo) / Agency (₹7,999/mo) via Razorpay Payment Links + HMAC-verified webhooks.

---

## System Architecture

```mermaid
flowchart LR
  U["User Query + Target & Rival Domains"] --> API["Next.js Server Route (/api/audit)"]
  API --> Cache{"SQLite (Phase 1) / Supabase Postgres (Phase 2) SHA-256 Cache"}
  Cache -- Hit --> Engine
  Cache -- Miss --> SD["Scrapingdog Client (429 Semaphore + Account Telemetry)"]
  SD --> G["/google (SERP + discussion_and_forums + peopleAlsoAsk + inline_shopping)"]
  G -- "ai_overview.scrapingdog_link (<2m TTL)" --> AIO["/google/ai_overview"]
  SD --> AIM["/google/ai_mode (text_blocks + references + shopping_results)"]
  SD --> GPT["/chatgpt (conversation blocks)"]
  G & AIO & AIM & GPT --> Engine["4-Surface Divergence, Rival Battle & Product Mode"]
  Engine -- "Top Organic #1 vs AI Winner" --> Scrape["/scrape?dynamic=false&formats=markdown (1 cr x 2)"]
  Scrape --> Diff["6-Signal Passage Diff + Before/After Simulator + JSON-LD Patch"]
  Diff --> Export["Export: JSON / CSV / Markdown / PDF (jsPDF)"]
  Diff --> Prompt["Agent Handoff: Cursor .mdc / Claude Code CLAUDE.md / MCP JSON"]
```

---

## Scrapingdog APIs Chained & Credit Budget

| Endpoint | Role in CiteDiff | Credits / Call |
|---|---|---|
| `GET /google` (`advance_search=true`) | Organic Top 10, `peopleAlsoAsk`, `discussion_and_forums`, `inline_shopping`, `ai_overview` trigger | `10` (or `5` std) |
| `GET /google/ai_overview` | Deferred AI Overview text & source citations (fetched immediately before 2-min TTL expiry) | `5` |
| `GET /google/ai_mode` | Conversational AI Mode `text_blocks`, hidden `references`, and `shopping_results` | `10` |
| `GET /chatgpt` | Live ChatGPT `conversation` turn blocks & entity/brand extraction | `10` |
| `GET /scrape` (`dynamic=false&formats=markdown`) | Clean Markdown of Organic #1 (AI-skipped) vs AI-cited Winner | `1` × 2 |
| `GET /google_images` | Studio image gallery (Phase 2, on-demand) | `10` |
| `GET /google_videos` | Studio video cards (Phase 2, on-demand) | `5` |
| `GET /account` | Live remaining credits, active threads & concurrency limit HUD | `0` |
| **Total per full uncached audit (Phase 1)** | **Full 4-surface matrix + rival battle + passage diff + patch** | **~32–37 cr** |

---

## Quickstart

### Prerequisites
* Node.js `>=22` (verified on `v22.22.2`)
* Scrapingdog API key (`SCRAPINGDOG_API_KEY`)

### Local Setup (Phase 1 — Hackathon MVP)
```bash
git clone https://github.com/SynthesisxLabs/CiteDiff.git
cd CiteDiff
npm install
cp .env.example .env.local
# Add SCRAPINGDOG_API_KEY=... inside .env.local
```

### Run & Verify
```bash
npx tsx scripts/seed-demo.ts   # Verify offline demo snapshots (pass --live with .env.local key to capture fresh scrapes)
npx vitest run                 # Run all 22 deterministic unit & API route test suites
npm run build && npm run dev   # Open http://localhost:3000
```

> **Stage / Offline Safety:** Switch seamlessly between **Cached Demo** (`data/demo-snapshots.json` + SQLite, zero credits) and **Live API** (real Scrapingdog requests logged to `credit_audit_log`).

### V1 Cloud SaaS Setup (Phase 2 — Planned)
```bash
# Additional env vars required (see .env.example)
# NEXT_PUBLIC_SUPABASE_URL=https://phclydisspfeasiflpbq.supabase.co
# NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
# SUPABASE_SERVICE_ROLE_KEY=sb_secret_...  # server-only, never NEXT_PUBLIC_
# RAZORPAY_KEY_ID=rzp_test_...
# RAZORPAY_KEY_SECRET=...                  # server-only
# RAZORPAY_WEBHOOK_SECRET=...             # server-only

# Apply Supabase migrations
npx supabase db push --db-url "postgresql://...@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres?pgbouncer=true"

# Deploy to Vercel
vercel deploy
```

---

## Documentation
* [Product Requirements Document (PRD)](docs/PRD.md)
* [Research & Development Technical Dossier (R&D)](docs/RND.md)
* [Architecture & Verified Scrapingdog Contracts](ARCHITECTURE.md)
* [Unified Build Plan (Phase 1 + Phase 2)](PLAN.md)
* [AI Engineering Contract](AGENTS.md)
* [Pitch Deck, Demo Script & Business Model](PITCH.md)
* [GTM & Monetization Strategy](docs/GTM_AND_MONETIZATION.md)
* [Contributing Guidelines](CONTRIBUTING.md)

---

## How We Used AI Coding Tools *(Hackathon Rule Disclosure)*
* Used AI coding assistants (Antigravity / Claude Code) during the official 24-hour build window (Nov 30 – Dec 1, 2026) following architecture and documentation design.
* **AI-assisted tasks:** Boilerplate scaffolding for Next.js App Router API routes, SQLite caching wrappers, Zod schema validators, Tailwind dashboard components, and unit tests.
* **Human ownership & verification:** All Scrapingdog API endpoints, parameter guards, `2-minute` `ai_overview` TTL handling, `.env.local` key isolation, live API tests, and stage demos were engineered, audited, and verified directly by the team.

---

## License
Distributed under the **MIT License**. See [LICENSE](LICENSE) for details.
