import { Loader2 } from "lucide-react";
import { ZeroCiteMark } from "@/components/ui/zerocite-mark";

export default function DashboardLoading() {
  return (
    <div
      className="flex min-h-screen flex-col bg-[#0d0d0f] text-[#f4f4f5]"
      aria-busy="true"
      aria-label="Loading ZeroCite Workbench"
    >
      {/* Matching Top Command Chrome */}
      <header className="flex h-12 items-center border-b border-white/[0.08] bg-[#0d0d0f]/95 px-3 sm:px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#140a05] ring-1 ring-white/15 shadow-[0_0_14px_rgba(255,91,20,0.18)]">
            <ZeroCiteMark className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-semibold tracking-[-0.02em] text-[#fff6ef]">
              Zero<span className="text-[#ff7a2e]">Cite</span>
            </span>
            <span className="text-[#52525b]">/</span>
            <span className="text-[#a1a1aa]">Dashboard</span>
          </div>
        </div>
      </header>

      {/* Honest Centered Loading State (no blank skeleton boxes) */}
      <main className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#161619] p-6 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#140a05] ring-1 ring-white/10">
              <Loader2
                className="h-4 w-4 animate-spin text-[#ff7a2e]"
                aria-hidden="true"
              />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-[#fff6ef]">
                Loading ZeroCite Workbench
              </h1>
              <p className="mt-0.5 text-xs text-[#a1a1aa]">
                Hydrating 4-surface cache, 6-signal matrix &amp; telemetry…
              </p>
            </div>
          </div>

          <div className="tessera-lenses mt-5 overflow-hidden rounded-full bg-[#222226]">
            <div className="line-shimmer h-1.5 w-full rounded-full" />
          </div>
        </div>
      </main>
    </div>
  );
}
