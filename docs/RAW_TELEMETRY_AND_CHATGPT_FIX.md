# Raw Telemetry, `/chatgpt`, & `/google/ai_overview` Root-Cause Diagnosis

> `/research` diagnostic summary for `http://localhost:3001/audit` (`media_1796061718572_049ddae9.jpg` & `media_1796061741011_687f2812.jpg`).

---

## 1. Why `/google/ai_overview` Displayed `{}` Inside Raw Telemetry

- **Symptom in screenshot:** `Raw Telemetry` -> `/google/ai_overview` showed `Status: OK (200) · 0ms · 0 cr (cached)` with `{}` in the dark JSON inspector, even though the UI extracted `6` AI Overview citations (`beastlife.in`, `valuelens.in`, etc.).
- **Root Cause (`src/lib/collector.ts`):**
  1. Scrapingdog `/google` frequently embeds the AI Overview block **inline** inside the `/google` SERP payload (saving a separate `/google/ai_overview` credit call).
  2. When `parseGoogleSearch()` returned `parsedGoogle.inlineAiOverview`, `collectSurfaces()` assigned `aiOverview = parsedGoogle.inlineAiOverview` and set `aioMeta.note = "Inline inside /google response"`, **but left `rawAiOverview = null`**.
  3. `raw-telemetry-lens.tsx` renders `report.rawPayloads?.aiOverview ?? {}`, which fell back to `{}`.
- **Fix Applied:** Extract `ai_overview` / `aiOverview` (or `parsedGoogle.inlineAiOverview`) from `googleRes.data` into `rawAiOverview` whenever inline AI Overview triggers.

---

## 2. Why `/chatgpt` Returned `NOT_PRESENT (200) · 27301ms · 10 cr` & Blank Output

- **Symptom in screenshot:** `Raw Telemetry` -> `/chatgpt` showed `Status: NOT_PRESENT (200) · 27301ms · 10 cr` with `{ "conversation": [], "markdown": "" }`, while `Audit Spent` showed `0 cr`.
- **Root Causes (`src/lib/collector.ts` & `src/lib/geo/report.ts`):**
  1. `chatGptBranch` sent `{ prompt, country: locale.chatgptCountry, web_search: "true" }` as the primary Scrapingdog `/chatgpt` call. Upstream telemetry (`task-2817` & audit logs) showed Scrapingdog frequently stalls `27s–37s` on `country` + `web_search=true` and returns HTTP `200` with empty `{ conversation: [], markdown: "" }`.
  2. Our previous retry guard only fell back to minimal `{ prompt }` when `initialChatGptRes.latencyMs < 15_000`, so a `27.3s` empty stall skipped the fallback completely.
  3. Meanwhile, `surfacesMeta` kept `estimatedCredits: 10` even on `NOT_PRESENT`, while `report.ts` summed `totalEstimatedCredits` only for `status === "OK"`, causing `10 cr` in the header vs `0 cr` in `Audit Spent`.
- **Fix Applied:**
  - Send `{ prompt: query }` **first** in `chatGptBranch`, falling back once to localized `web_search: "true"` only if the primary request returns HTTP `400` or empty `< 15s`.
  - Set `estimatedCredits: 0` on `/chatgpt` when `status === "NOT_PRESENT"` (`!chatGpt.assistantMarkdown`) so telemetry credits match `Audit Spent`.

---

## 3. Why `/scrape (2 URLs)` Missed Rival Markdown & UI Looked Unchanged on Brave

- **Rival Markdown (`src/lib/geo/types.ts`, `src/lib/geo/report.ts`, `src/components/audit/raw-telemetry-lens.tsx`):** Added `rivalMarkdown` to `RawSurfacePayloads`, included it in the `/scrape (URLs)` inspector tab alongside Target & AI Winner Markdown, and renamed `SQLite credit_audit_log` -> `Credit Audit Log` cleanly.
- **Browser Tab Reload Note:** The `Workspaces & Cloud` second-row wrap visible in the Brave screenshot (`localhost:3001/audit`) was from the pre-build client JS bundle cached in that open tab. A hard reload (`⌘R` / `⌘⇧R`) picks up the rebuilt Next.js client chunks.
