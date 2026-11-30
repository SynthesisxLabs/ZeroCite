# CiteDiff — 3-Minute Stage Pitch & Demo Blueprint

## 7-Slide Deck Outline
1. **Slide 1 — Hook:** *Ranking #1 on Google no longer buys the click. Meet CiteDiff: the open-source GEO Citation Debugger.*
2. **Slide 2 — Verified Problem:** Cross-engine GEO studies show only **11.0%** overlap between ChatGPT and Perplexity citations (*Profound* / *5WPR*), while Google AI Overview citations matching Google's organic Top 10 fell from **76.1% (mid-2025) to ~38% (early 2026)** (*Ahrefs*), and classic SEO metrics explain only **4%–7%** of AI citation variance (*Josh Blyskal / Profound*).
3. **Slide 3 — Why Legacy SEO & Single-API Wrappers Fail:** Rank checkers stop at blue links; early GEO tools count vanity brand mentions without diagnosing which missing table, answer block, or Reddit thread cost you the AI citation.
4. **Slide 4 — Architecture (Scrapingdog Depth):** Chains 6 Scrapingdog APIs (`/google` + `/google/ai_overview` `<2m` TTL + `/google/ai_mode` hidden refs & `shopping_results` + `/chatgpt` + `/scrape?formats=markdown` + `/account` live telemetry) behind a SQLite SHA-256 cache & `429` semaphore.
5. **Slide 5 — Live 2-Minute Demo:**
   * **0:00–0:45 (Preset 1 — Cached Instant):** `"best payment gateway for Indian startups"` -> show #1 organic domain getting 0 AI citations vs rival & Reddit `discussion_and_forums`; open 6-signal Markdown diff + 1-click patch (`0/6 -> 6/6`).
   * **0:45–1:15 (Preset 2 — Product Mode):** `"best whey protein under 3000 in India"` -> show `ai_mode.shopping_results` & missing `Product`/`Offer` schema.
   * **1:15–1:45 (Preset 3 — Live API Knockout):** Click **Live Run** on `"best web scraping API for AI agents"` right in front of Scrapingdog's team; show `/account` credits ticking live and the API Inspector drawer.
6. **Slide 6 — Credit Unit Economics:** ~32–37 credits/audit (`~5,400–6,250` audits per $40 / 200K Scrapingdog Lite plan → `<₹0.60/audit` → `$49/mo` B2B SaaS).
7. **Slide 7 — Roadmap & AI Tool Disclosure:** Transparent summary of AI coding tools used during the 24-hour build + 30-day open-source roadmap.
