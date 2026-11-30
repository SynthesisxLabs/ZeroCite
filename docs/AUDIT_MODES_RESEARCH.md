# ZeroCite Audit Scopes Research (`compare` / `single` / `query`)

Primary-source codebase investigation covering how ZeroCite supports **two websites**, **one website**, and **query-only** GEO audits across all 4 surfaces.

## 1. Root Causes Discovered in Existing Pipeline

1. **Snapshot Fallback Masking (`src/lib/snapshots.ts`)**
   - `hydrateSnapshotIntoCollected` previously used `overrideTarget || snapshot.targetDomain` and `overrideCompetitor || snapshot.competitorDomain`.
   - Passing empty strings (`""`) for 1-website or query-only audits evaluated as falsy in JS `||`, silently reverting cached runs to `razorpay.com` and `cashfree.com`.
   - Fixed via strict `override !== undefined` checks so omitted fields still hydrate preset defaults while explicit empty fields preserve `single` and `query` scopes.

2. **Rival Scorecard & Single/Query Auto-Discovery (`src/lib/geo/matrix.ts`)**
   - `buildRivalScorecard` previously returned `null` whenever `competitorDomain` was omitted.
   - Extended with three `benchmarkMode` strategies:
     - `explicit_rival` (`compare`): explicit `targetDomain` vs explicit `competitorDomain`.
     - `auto_ai_leader` (`single`): explicit `targetDomain` benchmarked against the auto-discovered `topAiWinnerDomain`.
     - `query_discovery` (`query`): organic #1 / `topParadoxDomain` benchmarked against `topAiWinnerDomain` when zero domains are entered.
   - `selectTwoScrapeUrls` also resolves explicit target URLs directly (`https://${cleanTarget}/` fallback when out of Top 10) while preserving automatic paradox/winner discovery in `query` mode.

3. **Pipeline & API Contract (`src/lib/geo/report.ts`, `src/app/api/audit/route.ts`, `src/lib/geo/types.ts`)**
   - Added `AuditScope = "compare" | "single" | "query"` to `AuditRequestSchema`, `RunAuditPipelineInput`, and `AuditReportPayload`.
   - If a caller leaves both domains blank or passes only one domain, the pipeline resolves the matching effective scope automatically without failing validation.

4. **Tessera Dashboard & Hook State (`src/hooks/use-audit-workbench.ts`, `src/components/dashboard/tessera-dashboard.tsx`)**
   - Added a 3-pill scope switcher (`2 Websites`, `1 Website`, `Query Only`) at the top of the Command Strip while keeping typed domain inputs preserved in client state across toggles.
   - Removed hardcoded fallback strings (`"razorpay.com"` / `"cashfree.com"`) in header, chart, and summary copy when rendering `single` or `query` reports.
