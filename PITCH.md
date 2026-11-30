# CiteDiff — Stage Pitch, Investor Deck & Demo Blueprint

## 9-Slide Deck Outline

---

### Slide 1 — Hook
> *"You're ranking #1 on Google. ChatGPT doesn't mention you. AI Overviews skip your page. And you have no idea why. Meet CiteDiff."*

**Tagline:** The first open-source GEO Citation Debugger — built to show you exactly *why* AI search skips your #1 page and generate the patch to fix it.

---

### Slide 2 — The Problem: AI Changed the Search Game
**Data points (all primary-source verified):**
* Google AI Overviews reach **~2 billion MAU**; Google AI Mode **>1B MAU**; ChatGPT **>900M WAU** — AI summaries are now where most high-intent buyers get their answers.
* AI-generated summaries reduce organic CTR by **45%–60%** *(Ahrefs / Pew Research, 2025–2026)*
* Only **11.0%** of ChatGPT-cited domains overlap with Perplexity *(Profound / 5WPR AI Citation Index)*
* Google AI Overview citations matching Google's organic Top 10 dropped from **76.1% → ~38%** *(Ahrefs, mid-2025 to early 2026)*
* Classic SEO metrics explain only **4%–7%** of AI citation variance *(Josh Blyskal / Profound)* — 93%–96% is unexplained by traditional tools

**The core pain:** You're doing everything "right" in SEO — but AI search is a completely different game, with no debugger.

---

### Slide 3 — The Market Gap & Why Now

**Market size:**
| Metric | Value |
|---|---|
| GEO Software Market (2026) | **$1.08B – $2.70B** |
| Projected Market (2030–2032) | **$17.1B – $33.7B** (13.6%–50%+ CAGR) |
| Enterprise marketers *planning* GEO | **92%** |
| Enterprise marketers *executing* GEO | **40.6%** |
| **The execution gap** | **51.4% of enterprise marketers have intent but no tool** |

**Why existing tools fail:**
* *Profound* ($399–$499/mo, enterprise-only) → just counts brand mentions, no diagnostic
* *Otterly.ai* ($29–$489/mo) / *Peec AI* ($95–$495/mo) / *AthenaHQ* ($295/mo) → vanity metrics, no passage-level diff
* All priced for US enterprise, excluding Indian D2C, SaaS growth teams, and agencies

**CiteDiff fills this gap at `<₹0.60/audit` (infrastructure cost).**

---

### Slide 4 — Who Are the Customers & Why Do They Need This

**Primary buyer personas:**

| Persona | Pain | Willingness to Pay |
|---|---|---|
| **Indian D2C Brand** (₹10–50Cr ARR) | AI shopping answers surface Nykaa/Amazon over their own storefront | ₹999–₹2,999/mo (Pro) |
| **B2B SaaS Growth Lead** | Ranks Top 3 for "best [tool] for Indian startups" but not in ChatGPT | ₹1,999/mo (Pro) |
| **SEO/GEO Agency** | Needs exportable, client-ready AI-search audit reports at scale | ₹7,999/mo (Agency) |
| **Competitive Intelligence Team** | Needs to prove where rivals steal AI recommendations | ₹1,999/mo (Pro) |

**Why they specifically need CiteDiff, not generic SEO tools:**
* Passage-level diff (not just rank positions)
* Multi-engine attribution (Google AIO + AI Mode + ChatGPT simultaneously)
* 1-click structural patch + Schema.org JSON-LD generation
* India-first pricing + `country=in` localization
* Export for Cursor/Claude Code/Antigravity agent workflows

---

### Slide 5 — Architecture & How It Works (Scrapingdog Depth)

**CiteDiff chains 7 Scrapingdog APIs in a single audit:**

```
Query + Domain → 4-Surface Collector → GEO Engine → Patch Generator
                      ↓                    ↓              ↓
   /google (advance_search=true, 10cr)   Divergence    JSON-LD Patch
   /google/ai_overview (<2min TTL, 5cr)   Matrix      Markdown Fix
   /google/ai_mode (10cr)              Rival Battle   FAQPage block
   /chatgpt (web_search=true, 10cr)   Product Strip
   /scrape (dynamic=false, 1cr×2)     6-Signal Diff
   /google_images (10cr) [Studio]
   /google_videos (5cr) [Studio]
   /account (0cr) [Live HUD]
```

**Architecture for V1 Cloud (Phase 2):**
`Next.js (Vercel) + Supabase Postgres (ap-northeast-2) + Razorpay Payment Links + Scrapingdog Studio`

Credit-safe: `~32–37 credits per full 4-surface audit` → `<₹0.60/audit` at infrastructure cost.

---

### Slide 6 — Live Demo (2 Minutes)

**0:00–0:45 (Preset 1 — Cached Instant):** `"best payment gateway for Indian startups"` → show #1 organic domain getting 0 AI citations vs rival & Reddit `discussion_and_forums`; open 6-signal Markdown diff + 1-click patch (`0/6 → 6/6`).

**0:45–1:15 (Preset 2 — Product Mode):** `"best whey protein under 3000 in India"` → show `ai_mode.shopping_results` & missing `Product`/`Offer` schema.

**1:15–1:45 (Preset 3 — Live API Knockout):** Click **Live Run** on `"best web scraping API for AI agents"` right in front of Scrapingdog's team; show `/account` credits ticking live and the API Inspector drawer.

---

### Slide 7 — Business Model & Revenue

**Pricing (India-first, Razorpay Payment Links):**

| Tier | Price | Audits/Month | Use Case |
|---|---|---|---|
| **Free** | ₹0 | 5 cached demo audits | Try before buy |
| **Pro** | ₹1,999/mo (\$49/mo equiv.) | ~54 live audits | SaaS teams, D2C brands |
| **Agency** | ₹7,999/mo (\$99/mo equiv.) | ~270 live audits | GEO agencies, enterprise |

**Unit Economics:**
* Infrastructure (Scrapingdog Lite, \$40/200K cr): `<₹0.60/audit`
* Pro margin at median usage: **~₹1,939/mo per customer (~97%)**
* Agency margin at median usage: **~₹7,939/mo per customer (~99%)**
* At **100 Pro customers:** ₹1,99,900 MRR (~₹24L ARR)
* At **50 Agency customers:** ₹3,99,950 MRR (~₹48L ARR)
* Break-even: **8–12 paying customers** (before team salary)

**Razorpay Payment Links integration** (no payment gateway setup overhead — Razorpay hosted checkout).

---

### Slide 8 — Scaling Roadmap

```
Now (Hackathon MVP)
  └─ Open-source, local Next.js + SQLite + 4-surface GEO workbench

Month 1–2 (V1 Cloud SaaS)
  └─ Vercel deploy + Supabase Postgres + Razorpay billing
  └─ Scrapingdog Studio JSON/Media preview + PDF/JSON/CSV export
  └─ 1-click agent handoff (Copy for Cursor / Claude Code)

Month 3–4 (V1.1 — Monitoring)
  └─ Scheduled GEO monitoring (weekly audit diffs, email alerts)
  └─ Multi-client batch export (Agency tier)

Month 4–6 (V2 — Developer Ecosystem)
  └─ CiteDiff CLI: `npx citediff audit "query" --domain=example.com`
  └─ CiteDiff MCP Server: Cursor / Claude Code / Antigravity native tool
  └─ Supabase region migration: ap-northeast-2 → ap-south-1 (Mumbai, India latency)

Year 2 (Platform)
  └─ White-label Agency dashboard
  └─ API access tier
  └─ GEO benchmark leaderboard (anonymized, community data)
```

---

### Slide 9 — Why CiteDiff Wins & AI Tools Disclosure

**Competitive moat:**
1. **Only tool that shows passage-level AI attribution** (not just rank positions or brand mentions)
2. **Multi-engine simultaneously** (Google AIO + AI Mode + ChatGPT in one audit)
3. **Generates the fix, not just the problem** (1-click Markdown + JSON-LD patch)
4. **India-first pricing** in a market dominated by US-dollar SaaS
5. **Agent-ready exports** (Copy-to-Cursor, MCP payload) — built for the AI-coding workflow

**Hackathon Rule Disclosure (AI Tools Used):**
* Used AI coding assistants (Antigravity / Claude Code) for boilerplate scaffolding of Next.js App Router API routes, SQLite caching wrappers, Zod schema validators, Tailwind dashboard components, and unit tests during the official 24-hour build window (Nov 30 – Dec 1, 2026).
* All Scrapingdog API contracts, `2-minute` `ai_overview` TTL handling, credit budgets, demo snapshots, and stage pitch logic were engineered, verified, and demoed directly by the team.
* All GEO data cited is primary-source verified (*Profound*, *Ahrefs*, *Josh Blyskal*, *5WPR*, *arXiv:2311.09735*).

---

## Appendix: 30-Day Post-Hackathon Open Source Roadmap
1. Week 1: Supabase Postgres migration + Vercel deploy (`M7`)
2. Week 2: Scrapingdog Studio + Multi-format export (`M8`)
3. Week 3: Agent Handoff Prompt Builder (`M9`)
4. Week 4: Razorpay Payment Links billing + SaaS pricing page (`M10`)
