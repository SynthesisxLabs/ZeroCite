# CiteDiff GTM & Monetization Strategy

> **Purpose:** Go-to-Market plan, pricing strategy, buyer personas, revenue model, and scaling roadmap for CiteDiff V1 Cloud SaaS.  
> **Updated:** November 30, 2026

---

## 1. Market Opportunity

### GEO Software Market (Primary-Source Verified)
| Metric | Value | Source |
|---|---|---|
| Global GEO Software Market (2026) | **$1.08B – $2.70B** | MarketsandMarkets / Grand View Research |
| Projected Market (2030–2032) | **$17.1B – $33.7B** | IDC / Mordor Intelligence |
| CAGR | **13.6% – 50%+** | — |
| AI Visibility Monitoring Share | ~35% of GEO segment | Grand View Research |
| Cloud Deployment Share | ~67% of GEO deployments | MarketsandMarkets |
| AI search reach (all engines combined) | **~3.9B+ total AI MAU/WAU** | Google I/O + OpenAI 2025 |
| Organic CTR drop from AI summaries | **45%–60%** | Ahrefs / Pew Research 2025–2026 |
| Enterprise planning GEO | **92%** | eMarketer / ConvertMate |
| Enterprise executing GEO | **40.6%** | eMarketer 2025 |
| **Execution gap = CiteDiff TAM** | **51.4% of enterprise marketers** | — |

### India-Specific Opportunity
* India is the **#2 market by Google AI Overviews adoption** (after US) and the **fastest-growing ChatGPT market** in Asia.
* Indian D2C brands (`₹10–500Cr ARR`), B2B SaaS startups, and performance agencies are spending ₹5–50L/year on SEO but have **zero India-priced GEO diagnostic tools** (all existing tools price in USD at $29–$495/mo).
* `country=in` localization in CiteDiff (using `google.co.in` and Hindi/English queries) is a **direct differentiator** vs US-first competitors.

---

## 2. Target Customer Segments & Buyer Personas

### Segment 1: Indian D2C Brands (Priority)
* **Company profile:** E-commerce brands, ₹10–500Cr ARR, selling via own site + Amazon/Nykaa/Flipkart. Categories: beauty, health, nutrition, fashion, home goods.
* **Pain:** AI shopping answers surface Nykaa/Amazon aggregator pages over their brand storefront. Missing `Product`/`Offer`/`AggregateRating` Schema.org markup.
* **Workflow in CiteDiff:** Run commercial query (`"best whey protein under 3000 in India"`) → inspect `ai_mode.shopping_results` → generate `Product`/`Offer` JSON-LD + spec table patch → export PDF for dev team.
* **Willingness to Pay:** ₹999–₹2,999/mo
* **Acquisition Channel:** LinkedIn (D2C growth leads), Product Hunt (India), YC W/S cohort Slack groups.

### Segment 2: B2B SaaS Growth & Content Teams (Core ICP)
* **Company profile:** Indian B2B SaaS startups, Series A–C, ₹10–100Cr ARR. Category: Fintech, HRtech, Edtech, Developer tools.
* **Pain:** Ranks Top 3 for high-intent queries (`"best payment gateway for Indian startups"`) but invisible in ChatGPT and Google AI Mode. CMO/Growth Lead can't explain why to board.
* **Workflow in CiteDiff:** 4-Surface Divergence Matrix → Rival Battle (`razorpay.com vs cashfree.com`) → 6-Signal Passage Diff → 1-click copy structural patch → export for Cursor/Claude Code.
* **Willingness to Pay:** ₹1,999/mo (Pro)
* **Acquisition Channel:** Dev communities (Hacker News, r/indiehackers), Twitter/X #indieSaaS, YC India.

### Segment 3: SEO & GEO Agencies (Agency Tier)
* **Company profile:** Indian digital marketing agencies managing 5–50 clients, with dedicated SEO/content teams.
* **Pain:** Clients ask "why aren't we in AI search?" but agencies have no repeatable, client-ready audit report format. Need multi-client batch processing and PDF/JSON exports.
* **Workflow in CiteDiff:** Batch audit runs per client → PDF export with citediff branding → JSON export for client CMS integration → agent-ready prompt for Cursor handoff.
* **Willingness to Pay:** ₹7,999/mo (Agency)
* **Acquisition Channel:** Agency Slack groups, LinkedIn agency owners, referral via Pro customers.

### Segment 4: Competitive Intelligence Teams
* **Company profile:** Strategy teams at large Indian corporates, funded startups, consulting firms.
* **Pain:** Need to prove where competitors steal AI-search share-of-voice, with hard evidence (not just SEO rank reports).
* **Workflow in CiteDiff:** Rival Battle mode → export Markdown audit dossier → share in board deck.
* **Willingness to Pay:** ₹1,999/mo (Pro)
* **Acquisition Channel:** Outbound LinkedIn, consulting firm partnerships.

---

## 3. Pricing & Revenue Model

### Pricing Tiers (Razorpay Payment Links — INR)

| Tier | Monthly Price | Annual Price | Audits/Month | Key Features |
|---|---|---|---|---|
| **Free** | ₹0 | ₹0 | 5 cached demo audits | 4-Surface Matrix, 6-Signal Diff, Markdown Export |
| **Pro** | ₹1,999/mo | ₹19,990/yr (save 2mo) | ~54 live audits | All Free + Live API, PDF/JSON/CSV Export, Agent Handoff Prompts |
| **Agency** | ₹7,999/mo | ₹79,990/yr (save 2mo) | ~270 live audits | All Pro + Multi-client batch, Priority support |

> **USD equivalent (for international buyers):** Pro ≈ \$24/mo, Agency ≈ \$97/mo (India-first pricing is a moat vs US competitors at \$49–\$495/mo).

### Unit Economics

| Metric | Value |
|---|---|
| Scrapingdog infrastructure cost | **\$40 / 200K credits** (`<₹0.60/audit`) |
| Scrapingdog cost per Pro customer (54 audits @ 37cr) | **~₹60/mo** (Scrapingdog variable cost) |
| Pro customer net margin | **~₹1,939/mo per customer (~97%)** |
| Agency customer net margin | **~₹7,939/mo per customer (~99%)** |
| Break-even (before team salary) | **8–12 paying customers** |
| MRR at 100 Pro + 50 Agency | **₹5,99,850/mo (~₹72L ARR)** |

### Razorpay Payment Links (Integration Plan)
* **No payment gateway setup overhead** — Razorpay hosted checkout page, SMS/email notification built-in.
* `POST /api/billing/create-link` → Razorpay creates Payment Link URL → user clicks to pay.
* Webhook `payment_link.paid` → grant plan in `subscriptions` table (Supabase).
* Idempotent via `razorpay_event_id` UNIQUE index in `billing_orders`.

---

## 4. Go-to-Market Strategy

### Phase 1: Launch & Traction (Month 1–2)
1. **Open-source launch:** GitHub release + Product Hunt + HackerNews Show HN post. Goal: 100 stars, 50 free signups.
2. **Scrapingdog partnership:** Cite CiteDiff as official hackathon winner use case in Scrapingdog's blog. Cross-promotion to their developer community.
3. **Demo videos:** 90-second Loom demo targeting each persona (D2C brand, SaaS Growth Lead, GEO Agency). Post on LinkedIn, Twitter, YouTube.
4. **Free tier as funnel:** 5 cached demo audits with no signup required → captures intent → upgrade prompt after 3rd audit.

### Phase 2: Paid Conversion (Month 2–3)
1. **Outbound to Indian SaaS:** Manual outreach to 50 YC-backed Indian startups via LinkedIn. Demo `razorpay.com vs cashfree.com` use case.
2. **Agency partnership:** Partner with 3–5 Indian SEO agencies to resell Agency tier (revenue share).
3. **Content marketing:** Weekly GEO diagnostic teardowns (e.g., "Why [Brand X] is invisible in AI search and how to fix it") — builds trust and SEO presence.

### Phase 3: Developer Ecosystem (Month 4–6)
1. **CiteDiff CLI:** `npx citediff audit` — targets developer-first growth teams and Cursor/Claude Code users.
2. **MCP Server:** CiteDiff as a native tool for Cursor + Claude Code + Antigravity agent workflows.
3. **Community:** GEO diagnostic leaderboard (anonymized benchmark data), Discord/Slack community.

---

## 5. Competitive Positioning

| Competitor | Price | What They Do | What They Miss | CiteDiff Advantage |
|---|---|---|---|---|
| Profound | \$399–\$499/mo (enterprise, no self-serve) | Brand mention count across AI engines | No passage-level diff, no patch generation | 97% lower cost + diagnostic + fix |
| Otterly.ai | \$29–\$489/mo | Monitors brand in AI answers | No structural GEO analysis, US-priced | India pricing + multi-engine + JSON-LD patch |
| Peec AI | \$95–\$495/mo | AI visibility tracking | No rival battle, no passage diff | Deterministic 6-signal scoring + before/after |
| AthenaHQ | \$295/mo Starter | AI search auditing | Enterprise-only, no agent export | Open-source + agent handoff (Cursor/Claude Code) |
| Traditional SEO (Semrush, Ahrefs) | \$99–\$499/mo | Rank tracking, backlinks | Zero AI citation analysis | First-mover in AI citation debugging |

**CiteDiff's unfair advantages:**
1. **Only tool with passage-level AI attribution diff** (not just rank or mention counts)
2. **Generates the fix** (Markdown + JSON-LD patch, 1-click)
3. **India-first pricing** (₹1,999/mo vs \$295–\$499/mo competitors)
4. **Agent-ready exports** (Cursor `.mdc`, Claude Code `CLAUDE.md`, MCP JSON)
5. **Open-source core** (trust + community + CLI moat)

---

## 6. Revenue Projections

| Month | Free Users | Pro Customers | Agency Customers | MRR |
|---|---|---|---|---|
| M1 | 50 | 2 | 0 | ₹3,998 |
| M2 | 150 | 8 | 1 | ₹23,991 |
| M3 | 400 | 20 | 3 | ₹63,977 |
| M6 | 1,000 | 60 | 10 | ₹1,99,870 |
| M12 | 3,000 | 180 | 40 | ₹6,79,780 (~₹81L ARR) |

> **Conservative model** at 10% free→Pro conversion and 5% Pro→Agency conversion. No viral coefficient or partnership revenue included.
