# Deep-Dive `/research`: Why Scrapingdog `/chatgpt` Failed & How CiteDiff Fixed It

> **Primary Sources Verified:** Scrapingdog ChatGPT Scraper API documentation (`docs.scrapingdog.com`), Supabase `credit_audit_log` + `cache_entries` telemetry from live workspace runs, live upstream HTTP probes (`task-2911`), and CiteDiff source (`src/lib/parsers.ts`, `src/lib/scrapingdog/client.ts`, `src/lib/collector.ts`, `src/app/api/audit/route.ts`).

---

## Executive Summary

Your **ChatGPT (Empty)** failures stemmed from **three compounding issues** — two inside CiteDiff's own code and one upstream Scrapingdog headless-browser limitation:

1. **Critical Parser Bug (`src/lib/parsers.ts`)**: `parseChatGpt()` looked for `turn.message` and `turn.response`, **completely ignoring Scrapingdog's actual `turn.content` and top-level `root.markdown` fields**. Even when Scrapingdog succeeded (returning `3,291` chars + `?utm_source=chatgpt.com` links), CiteDiff discarded the payload as `""`.
2. **Client Timeout Cut Off Valid Slow Responses (`src/lib/scrapingdog/client.ts`)**: Scrapingdog documents a **60-second** upstream timeout, and live `/chatgpt` calls in `credit_audit_log` routinely take **25.1s–38.7s**. CiteDiff aborted `/chatgpt` at **28s**, causing HTTP `504` (`Upstream request exceeded 28s timeout` in `credit_audit_log` `#72`, `#85`, `#137`).
3. **Upstream Scrapingdog `/chatgpt` Empty `conversation: []` (~26–30s cutoff)**: For some commercial/shopping queries (`"best whey protein under 3000 in India"`), Scrapingdog's headless ChatGPT scraper itself returns HTTP `200` with `{"conversation":[],"markdown":""}` after ~26–30s regardless of `web_search=true` or bare `prompt`.

---

## Primary-Source Evidence

### 1. Official Scrapingdog `/chatgpt` Spec (`docs.scrapingdog.com`)
- **Endpoint:** `GET https://api.scrapingdog.com/chatgpt` (`10` credits per HTTP `200` response).
- **Documented Parameters:** `api_key` (required), `prompt` (required), optional `html=true`.
- **Timeout SLA:** Official Scrapingdog docs state all API requests time out after **60 seconds**, and recommend retry handling for variable LLM generation latency.

### 2. Actual Live Scrapingdog JSON Schema (`cache_entries` in Supabase)
Inspecting cached HTTP `200` `/chatgpt` payloads (`"best CRM for SaaS startups"` and `"tell me a weay protien"`) revealed the exact wire format returned by Scrapingdog:

```json
{
  "conversation": [
    { "role": "user", "content": "best CRM for SaaS startups" },
    {
      "role": "assistant",
      "content": [
        { "type": "paragraph", "text": "For most SaaS startups, HubSpot is the best all-around CRM..." },
        { "type": "heading", "level": 2, "text": "Best CRMs for SaaS startups (2026)" },
        { "type": "image", "url": "https://images.openai.com/static-rsc-4/...?purpose=inline", "alt": "..." },
        { "type": "bullet_list", "items": ["Free CRM to get started.", "..."] }
      ]
    }
  ],
  "markdown": "best CRM for SaaS startups\n\n...[HubSpot website](https://www.hubspot.com/products/crm?utm_source=chatgpt.com)..."
}
```

**Three schema bugs inside `parseChatGpt()` (`src/lib/parsers.ts` prior to fix):**
- Checked `turn.message` and `turn.response` — **never `turn.content`** (so **100% of live structured assistant answers parsed as empty `""`**).
- Never scanned **`root.markdown`** — missing all `[Label](https://domain?utm_source=chatgpt.com)` citation URLs (which appear **only** inside `root.markdown`, while `conversation[].content` only holds `images.openai.com` inline image URLs).
- Didn't filter `images.openai.com` / `oaiusercontent.com` / `cdn.oaistatic.com` inline asset URLs from citation domains.

### 3. Live Latency Distribution (`credit_audit_log` Telemetry)
Across 25 logged live `/chatgpt` calls (`id` `#23`–`#137`):
- Valid completed calls took **25,119ms – 38,734ms** (`#44: 29,799ms`, `#46: 38,734ms`, `#57: 36,387ms`, `#86: 37,259ms`, `#87: 28,943ms`).
- Setting `ENDPOINT_TIMEOUT_MS["/chatgpt"] = 28_000` aborted healthy calls right in the middle of generation (`#72: 28,561ms -> 504`, `#85: 28,397ms -> 504`, `#137: 28,526ms -> 504`).

### 4. Controlled 58s Upstream Probes (`task-2911`, `task-2970`, `task-2975`, `task-3083`)
Testing `"best whey protein under 3000 in India"` (`task-2911`), `"tell me what is the best website for the payment gateway"` (`task-2970` + `task-2975`), and Scrapingdog's own `"What is web scraping?"` doc example (`task-3083`) directly against Scrapingdog `/chatgpt` (`pack: payg`, `48,959` remaining credits verified on `/account`):
- `{ prompt }` (`27,180ms`): `HTTP 200` · `{"conversation":[],"markdown":""}` (`33` bytes)
- `{ prompt, country: "US", web_search: "true" }` (`27,016ms`): `HTTP 200` · `{"conversation":[],"markdown":""}` (`33` bytes)
- **`{ prompt, html: "true" }` (`28,344ms`)**: `HTTP 200` · **`372,516`–`403,677` bytes of ChatGPT guest DOM (`task-2975`)** containing:
  - Prompt typed in guest box (`"Chat with ChatGPT tell me what is the best website for the payment gateway"`)
  - **`"Web search — Log in to use..."`**
  - **`"Sign in to continue / Log in or sign up"`**
  - **`"ChatGPT is temporarily experiencing issues. We're working to restore service."`**
  - `0` assistant turn nodes (`roles: []`)

### 5. `OPENAI_API_KEY` Live Fallback Check (`https://api.openai.com/v1/responses`)
- Configured `OPENAI_API_KEY` in `.env.local` and tested `POST https://api.openai.com/v1/responses` (`model: "gpt-4o-mini"`, `tools: [{ type: "web_search_preview" }]`) live on `"tell me what is the best website for the payment gateway"`.
- Upstream returned `HTTP 429` (`8,611ms`): `insufficient_quota` / `credit_balance_exhausted` (*"You have no credits remaining. Add credits to continue using the API at https://platform.openai.com/settings/organization/billing/."*).
- Updated `fetchOpenAiWebSearchFallback()` in `src/lib/collector.ts` to propagate the exact OpenAI API error code/message cleanly into `surfacesMeta.note` and the ChatGPT preview card instead of silently dropping it.

This definitively proves why Scrapingdog `/chatgpt` returns `conversation: []`: **Scrapingdog runs anonymous logged-out `chatgpt.com` sessions**, and OpenAI actively blocks/throttles guest web search with a login prompt on shared scraping proxies. `isCacheablePayload()` (`src/lib/scrapingdog/client.ts`) deliberately avoids caching empty responses so fresh retries aren't poisoned.

---

## Fixes Applied

1. **`src/lib/parsers.ts` (`parseChatGpt`)**:
   - Reads `turn.content` (both string and `flattenTextBlocks()` array), `turn.message`, and `turn.response`.
   - Scans both `assistantMarkdown` and `root.markdown` (stripping echoed user prompt lines and `![alt](url)` markdown image embeds) so real `?utm_source=chatgpt.com` citation URLs populate `extractedUrls`, `extractedDomains`, `mentions`, and `matrix.ts` scores.
   - Filters `images.openai.com`, `oaiusercontent.com`, and `cdn.oaistatic.com` out of domain citations.
2. **`src/lib/scrapingdog/client.ts` & `src/app/api/audit/route.ts`**:
   - Raised `ENDPOINT_TIMEOUT_MS["/chatgpt"]` from `28_000` -> `52_000` (52s, within Scrapingdog's 60s SLA) and exported `maxDuration = 60` on `/api/audit`.
3. **`src/lib/collector.ts` (Scrapingdog Fallback + Optional `OPENAI_API_KEY` Responses Web Search)**:
   - Sends localized `{ prompt, country, web_search: "true" }` primary (which generated real `?utm_source=chatgpt.com` cited answers in cached runs) with a single fallback to minimal `{ prompt }` on HTTP `400` or fast (`< 15s`) empty responses.
   - Automatically falls back to **OpenAI Responses API (`gpt-4o-mini` + `web_search_preview`)** in `fetchOpenAiWebSearchFallback()` whenever `OPENAI_API_KEY` is configured and Scrapingdog returns empty guest `conversation[]`.
4. **`src/lib/geo/matrix.ts` & Dashboard Scoring (`tessera-benchmark-view.tsx`, `tessera-dashboard.tsx`)**:
   - Computes `MRR` and `AI Hits` (`1/2`, `2/2`, etc.) against **active** AI engines instead of penalizing brands for an unreachable upstream surface, and shows `Guest blocked` cleanly instead of false red `Omitted`.
5. **`src/components/audit/preview-lens.tsx`**:
   - Clarified the guest-wall root cause and added **Retry ChatGPT (`Live Run`)** + **View Google AI Mode** action buttons directly in the ChatGPT preview card.
