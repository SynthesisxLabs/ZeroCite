# /audit Web Interaction & Layout Diagnostics Research

Primary-source browser and React tree audit explaining why user interactions failed or felt unresponsive on `/audit`.

## Issues Found & Resolved

1. **React Hydration Mismatch (`Minified React error #418`)**
   - `formatRelativeTime(epochMs)` in `src/components/dashboard/tessera-dashboard.tsx` called `Date.now()` directly during SSR and initial client hydration, creating mismatches on telemetry rows (`Recent activity`).
   - Fixed with mounted-only `hydratedNow` state initialized in `useEffect` (`"Logged"` on SSR / first pass, relative elapsed formatting post-mount).

2. **`Enter` Key Submission Broken in Command Strip Inputs**
   - The top `⌘K` search bar was wrapped in `<form>`, whereas the main Command Strip (`Search Query`, `Website 1 (Target)`, `Website 2 (Rival)`) used a plain `<div>`/`<section>` and `type="button"` CTA — causing pressing `Enter` in any main input to do nothing.
   - Wrapped the Command Strip grid in `<form onSubmit={(e) => { e.preventDefault(); void wb.executeAudit(); }}>` with `type="submit"` CTA.

3. **2-Line Tab Wrapping on `1280x800` and `1440x900` Viewports**
   - At `1280x800` (`main` width `704px`) and `1440x900` (`main` width `864px`), `flex-wrap` pushed `Workspaces & Cloud` / `Benchmark` onto a second row below the tab underline border.
   - Switched tab strip to `flex-nowrap overflow-x-auto whitespace-nowrap` with concise labels (`Summary`, `4-Surface Matrix`, `SERP & AI`, `6-Signal Diff`, `Telemetry`, `Benchmark`, `Cloud Hub`) and `shrink-0`.

4. **Auto-Scroll Click Interference on `6-Signal Diff` → `Telemetry`**
   - Smooth scroll (`behavior: "smooth"`) to `#passage-diff` shifted the header away from the cursor mid-click when navigating quickly to adjacent tabs. Switched to instant `behavior: "auto"`.

5. **No-Op / Inverted `+ New Audit`, `Run`, `Generate Patch`, and Empty `Saved Runs 30`**
   - `+ New Audit` collapsed the Command Strip instead of focusing it; `Generate Patch` copied text silently without opening `6-Signal Diff`; `Saved Runs 30` on unauthenticated `/audit` showed a blank sign-in card hiding session telemetry logs.
   - Fixed `+ New Audit`, `New audit run`, and `Run` to open and focus the Query field, `Generate Patch` to copy & open `6-Signal Diff`, and `TesseraCloudView` to surface recent session telemetry logs on `/audit` alongside the Supabase Sign-In prompt.
