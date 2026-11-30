# ZeroCite Live Audit Latency Profile & Optimization Research

Primary-source telemetry analysis explaining the observed `106.4s` live audit stall and the DAG pipelining + fail-fast timeout architecture implemented to compress uncached audits by 3x–4x.

---

## 1. Root Causes Observed in Live Telemetry Logs (`GET /api/telemetry`)

Inspection of real Scrapingdog calls (`logs id: 32–46`) identified four sequential stalls that compounded into `90s–130s` live wait times:

1. **Sequential Double `/chatgpt` Call (`53.0s` alone — logs #35 & #36)**
   - Call #1 (`country=IN`, `web_search=true`) took `26,968ms` returning empty `conversation[]`.
   - Call #2 (`prompt` only) then fired **serially** for `26,048ms`, burning **53.0s** and holding back `/google/ai_overview` and `/scrape`.
2. **Sequential `/scrape` Retry on Already-Failed Hosts (`63.0s` — logs #41 & #45)**
   - `/scrape (dynamic=false)` on `vyomcloud.com` took `31,440ms` and failed with `HTTP 400`.
   - `scrapeMarkdownPageWithFallback` unconditionally escalated to `/scrape (dynamic=true)`, waiting another `31,577ms` to fail with `HTTP 400` (`63.0s` wasted on a single broken URL).
3. **4-Wave Serial Execution Blocking (`/google + /ai_mode + /chatgpt -> /ai_overview -> /scrape`)**
   - `collectFourSurfacesLive` blocked `/google/ai_overview` and URL scraping until the slowest `/chatgpt` call (`29–39s`) resolved, adding another `3.5s + 3–63s` serially afterward.
4. **Undersized Client Semaphore & Uniform 55s Timeouts (`src/lib/scrapingdog/client.ts`)**
   - `MAX_CONCURRENCY = 3` throttled concurrent execution below Scrapingdog Lite's `concurrency_limit: 5`, while every endpoint shared `REQUEST_TIMEOUT_MS = 55_000`.

---

## 2. DAG Pipelining & Fail-Fast Fixes Implemented

1. **Concurrent Google→AI Overview Branch (`src/lib/collector.ts`)**: `/google/ai_overview` launches the instant `/google` resolves (~4–15s), never waiting on `/chatgpt`.
2. **Speculative Overlapping URL Scraping (`src/lib/geo/report.ts` + `onSearchSurfacesReady`)**: Once `/google + /google/ai_overview + /google/ai_mode` finish (~12–16s), `selectTwoScrapeUrls` immediately launches both `/scrape` requests **in parallel with the still-running `/chatgpt` call**.
3. **Fail-Fast `/scrape` Policy & Endpoint Timeout Budgets (`src/lib/scrapingdog/client.ts`)**:
   - Raised `MAX_CONCURRENCY = 5` matching Scrapingdog Lite concurrency (`5`).
   - Added endpoint-specific timeouts (`/scrape`: `11s`, `/google/ai_overview`: `12s`, `/google`: `18s`, `/google/ai_mode`: `18s`, `/chatgpt`: `28s`).
   - `/scrape` only escalates to `dynamic=true` when `staticRes.ok === true` with thin JS HTML (`<400` chars) — skipping redundant headless retries on `400/403/404/410/504` hosts.
   - `/chatgpt` retries with `{ prompt }` only on `400` or fast empty responses (`<15s`), preventing `27s + 26s` double waits.
