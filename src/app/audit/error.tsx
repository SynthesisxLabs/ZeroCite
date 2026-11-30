"use client";

import { AlertCircle, RotateCcw } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <div className="w-full rounded-xl border border-[#e4e4e7] bg-white p-6">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 bg-[#fff1f2] text-[#be123c]">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-base font-semibold text-[#18181b]">
          <span className="zerocite-gradient-text">ZeroCite</span> encountered an unexpected error
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#52525b]">
          {error.message || "Unable to render the GEO workbench."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#4f46e5] px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 active:translate-y-px"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reload Workbench</span>
        </button>
      </div>
    </main>
  );
}
