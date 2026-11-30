# ZeroCite Quantitative GEO Benchmark: Audit, Architecture & Implementation Plan

> Primary-source codebase audit + quantitative evaluation design for upgrading ZeroCite from a 6-point binary heuristic into an empirically calibrated GEO measurement and benchmarking engine.

---

## 1. Current State & Quantitative Gaps (Observed in Source)

Inspection of the current scoring, matrix, parsing, and snapshot layers reveals five concrete bottlenecks preventing ZeroCite from claiming statistical or predictive validity:

### 1.1 Uncalibrated Binary Scoring (`src/lib/geo/diff.ts:65-231`)
- All 6 structural signals return strict binary `0 | 1` points summed into `totalScore` (`0–6`), with no continuous weighting, variance, or feature importance fitting.
- **Threshold mismatch:** `direct_answer_lead` displays `"(35–80w)"` (`diff.ts:155`), while code checks `wc >= 30 && wc <= 85` (`diff.ts:90`) inside an `180`-word opening budget without checking declarative answer relevance to the query.
- **Un-deduplicated quantitative density:** `numerical_density` collects regex matches (`diff.ts:102`) without deduplicating repeated tokens, excluding `2020–2026`, with floor denominator `120` words (`diff.ts:107`).
- **Time-bound & region-locked heuristics:**
  - `freshness_markers` hardcodes `2025|2026` (`diff.ts:114`) instead of relative year windows or HTTP/schema dates (`dateModified` / `datePublished`).
  - `attribution_schema` matches `RBI|NPCI|FSSAI|NABL|Eurofins` alongside any `https?:\/\/` URL (`diff.ts:147`), even though `/scrape` runs with `formats: "markdown"` (`collector.ts:349,381`), meaning raw HTML `<script type="application/ld+json">` is never actually inspected.

### 1.2 Hardcoded Simulation (`src/lib/geo/patcher.ts:24-204`)
- `buildPassageDiffAndPatches` hardcodes `simulatedAfterScore: 6` (`patcher.ts:196`) and formats `**${targetScore}/6 -> 6/6**` (`patcher.ts:160`) without merging `markdownPatch` into `targetPage` or re-running `scorePageMarkdown`.
- In `passage-diff-section.tsx`, toggling **Simulate** deterministically flips every signal to pass rather than measuring actual structural delta.

### 1.3 Parser Matching Noise (`src/lib/parsers.ts:388-497`)
- `parseChatGpt` checks `lowerAnswer.includes(domain)` without domain-boundary anchoring (`parsers.ts:452`), allowing substring collisions (e.g., `ai.com` inside `openai.com`).
- Brand matching skips stems shorter than 4 characters (`stem.length >= 4`, `parsers.ts:463` — missing `ibm.com`, `tcs.com`) and fails to tokenize split brand names (`brightdata.com` vs `"Bright Data"`).
- Bare domains extracted in `extractedDomainSet` (`parsers.ts:421-428`) use a truncated TLD whitelist and are dropped unless present in `candidateDomains` built from Google/AI results.
- Sentiment/negation blind spot: `"Avoid <Brand>"` still sets `chatGptMentioned = true`.

### 1.4 Selection Bias in Matrix Discovery (`src/lib/geo/matrix.ts:154-193`)
- `topAiWinnerDomain` sorts tied AI counts by **descending** `organicRank ?? 99` (`(b.organicRank ?? 99) - (a.organicRank ?? 99)` at `matrix.ts:187`), deliberately favoring lower-ranking organic underdogs over #1 AI authorities. That is great for storytelling ("underdogs beat #1"), but distorts quantitative correlation if used directly as "average AI winner quality".

### 1.5 No Ground-Truth Corpus or Empirical Validation (`data/demo-snapshots.json`)
- Internal data consists solely of **3 snapshots** (`preset-payment-gateway-in`, `preset-whey-protein-in`, `preset-scraping-api-agents`).
- All uplift figures (`~30%–41%` on `Position-Adjusted Word Count`, `11.0%` cross-engine overlap) come from external literature (`arXiv:2311.09735` Aggarwal et al., KDD 2024; *Profound*; *Ahrefs*; Google Search Central AI features documentation) rather than measured on ZeroCite outputs.

---

## 2. Target Quantitative Benchmark Standards

Grounded in `arXiv:2311.09735` (*GEO-bench* — Aggarwal et al., ACM KDD 2024) and classic IR/calibration methodology:

| Layer | What We Measure | Quantitative Metrics |
| :--- | :--- | :--- |
| **1. Extraction Fidelity** (`parsers.ts`) | Accuracy of URL, domain, brand-stem, and sentiment extraction across AI Mode, AIO, and ChatGPT responses | Entity/Citation **Precision, Recall, F1** against human-annotated JSON fixtures; Negation false-positive rate |
| **2. Visibility Scoring** (*GEO-bench* aligned) | How visible a source actually is inside synthesized AI answers (replacing raw binary presence) | **Citation Presence** (`0/1`), **Citation Rank `1/k` (MRR)**, **Position-Adjusted Word Count (PAWC)** weighted by earlier sentence/token position (`arXiv:2311.09735`), and **Cross-Engine Overlap** |
| **3. Predictive Validity** (`score` → Citation) | Does ZeroCite's page score actually separate AI-cited winners from skipped organic #1 pages? | **Spearman rank correlation `ρ`**, **AUROC** (cited vs skipped), **NDCG@5**, **Calibration ECE & Brier Score** (comparing predicted probability vs empirical rate) |
| **4. Causal Counterfactual Uplift** (`patcher.ts`) | Do patched passages/JSON-LD improve extraction when replayed in generative RAG / live re-crawls? | **Blind LLM Judge Win-Rate** (patched vs unpatched chunk), **Δ PAWC (%)**, **Δ Citation Rate (pp)**, **Paired Wilcoxon signed-rank `p`-value** (`p < 0.01`), 95% Bootstrap CIs |

---

## 3. Deep 5-Phase Implementation Plan

### Phase 1 — Stratified Benchmark Dataset (`data/benchmark/` + Schema)
- Build a reproducible **150–300 query corpus** (`data/benchmark/queries.jsonl`) stratified evenly across:
  - **5 Intent Buckets**: Comparisons (`X vs Y`), Product/Price (`best X under Y`), Developer/API Docs, Local/Regulatory Finance/Health (YMYL), Open Informational (`how/why`).
  - **3 Regions**: `in`, `us`, `uk`.
  - **Paired Page Snapshots (`N >= 600` pages)**: Capture BOTH raw Markdown AND raw HTML `<head>` / `<script type="application/ld+json">` for Organic #1–5 + Top Cited AI URLs via `/scrape`.
- Annotate a **50-response Gold Extraction Set** (`data/benchmark/chat_entities_gold.json`) marking true positive domains, multi-word brands (`"Bright Data"` → `brightdata.com`), negative mentions (`sentiment: "negative"`), and non-brand homonyms (`"smart"`, `"best"`).

### Phase 2 — Parser & Collector Integrity Fixes
1. **Boundary-Safe URL & Brand Matching (`src/lib/parsers.ts`)**:
   - Replace `lowerAnswer.includes(domain)` with boundary regex `(?:^|[^a-z0-9-])example\.com(?:$|[^a-z0-9-])` + normalized hostname comparison from full URLs and generic TLD extraction (`/\b([a-z0-9-]{2,}\.(?:com|org|net|io|ai|dev|edu|gov|co\.[a-z]{2}|[a-z]{2}\.in))\b/gi`).
   - Build a clean brand-alias / camelCase splitter (`brightdata.com` ↔ `Bright Data`, `hdfcbank.com` ↔ `HDFC Bank`), support exact uppercase acronyms for `<4`-char known domains (`IBM`, `TCS`), and attach lightweight polarity (`positive | neutral | negative`) via local dependency/cue window.
2. **True HTML + JSON-LD Signal Extraction (`src/lib/collector.ts` & `diff.ts`)**:
   - Capture raw HTML JSON-LD blocks (or fetch lightweight `raw_html` / parse `<script type="application/ld+json">`) rather than inferring Schema.org presence from Markdown text.
   - Replace hardcoded `2025|2026` regex with `new Date().getFullYear()` rolling 18-month check + ISO date / Schema `dateModified` check.
   - Deduplicate extracted numeric/unit tokens in `numerical_density` and align `direct_answer_lead` wording (`30–85` words) + query-keyword overlap inside the lead paragraph.

### Phase 3 — Continuous Calibrated GEO Index (`0–100`) & Real Simulation (`diff.ts` + `patcher.ts`)
- Replace fixed binary `0–6` total with two complementary views:
  1. Backward-compatible `6-signal checklist` (`passed/total`) for quick UX scanning.
  2. **`CiteScore (0–100)`**: Continuous weighted logistic / ridge-regression score trained on out-of-fold splits of the Phase 1 corpus using continuous features:
     - `f1`: Lead passage length Gaussian peak + query keyword cosine/BM25 similarity.
     - `f2`: Structured data richness (`Markdown/HTML table count & column density` + validated `JSON-LD` type & required properties matching visible DOM, per Google Search Central guidelines).
     - `f3`: Unique verified quantitative claims per 500 words (log-scaled & capped to prevent stuffing).
     - `f4`: Recency decay `exp(-days_since_update / 365)`.
     - `f5`: Semantic PAA coverage (`matched_paa / total_paa`, computed continuously).
     - `f6`: Primary source / outbound authority density + clean provenance.
     - `f7`: Syntactic scannability / passive fluff penalty (penalizing keyword stuffing per `arXiv:2311.09735`).
- **Honest `simulatedAfterScore`**: Splice `markdownPatch` cleanly into a copy of `targetPage` Markdown and actually re-run `scorePageMarkdown` + `CiteScore` rather than hardcoding `6`.
- **Add Per-Surface Visibility Metric (`PAWC` & `MRR`)**: Compute `Position-Adjusted Word Count` from attributed citation snippets/sentences in `aiOverviewAnswer`, `aiModeAnswer`, and `chatGptAnswer`.

### Phase 4 — Automated Offline + Counterfactual RAG Benchmark Harness (`scripts/eval-benchmark.ts`)
Create a reproducible benchmark runner (`npm run eval:benchmark`) outputting versioned JSON + Markdown reports (`benchmarks/reports/latest.json`, git-tracked metrics snapshot):
1. **Track A — Parser F1 Suite**: Evaluates `parseChatGpt`, `parseAiOverview`, `parseAiMode` against the 50-response Gold Set (`Precision`, `Recall`, `F1 >= 0.92` gate).
2. **Track B — Predictive Correlation & Discrimination (Zero Live API Cost on Cached Corpus)**:
   - Evaluates out-of-fold 5-fold cross-validated `CiteScore` on all captured `(query, page, cited_flag, pawc)` tuples.
   - Reports **AUROC** (target `>= 0.78`), **Spearman `ρ`** against PAWC & Citation Rank, **NDCG@5**, **Brier Score**, and **ECE** calibration curve bins.
   - Runs **Signal Ablation** (drop-1 feature impact on AUROC) so every weight in `CiteScore` has an empirical justification.
3. **Track C — Counterfactual Patch Replay Benchmark**:
   - Uses a deterministic multi-source synthesis harness (blind LLM RAG synthesizer fed Top-5 search pages per query, comparing *Original Target Page* vs *ZeroCite-Patched Target Page* across `N = 50` Paradox queries).
   - Measures **Δ PAWC (%)**, **Δ Citation Rate (pp)**, and **Paired Wilcoxon signed-rank `p`-value** (`H0: median Δ PAWC <= 0`), mirroring the `arXiv:2311.09735` evaluation protocol cleanly.
4. **Track D — Longitudinal Live Tracker (`Cron`)**:
   - Tracks 20 user-controlled or partner test URLs before/after deploying JSON-LD & Markdown patches via scheduled weekly monitors (`ai_overview`, `ai_mode`, `chatgpt` citation delta over 14–28 days).

### Phase 5 — CI Regression Gate & Tessera "Benchmark Lab" View
- Add CI check rejecting PRs that drop Parser F1 or Cross-Validated AUROC below baseline tolerances.
- Add a **Benchmark Metrics** card/view inside `TesseraDashboard` (`Workspaces & Cloud` or `6-Signal Diff` drawer) displaying calibrated `CiteScore (0–100)` + empirical confidence intervals (`± CI`) + `PAWC %` instead of an opaque hardcoded `6/6`.
