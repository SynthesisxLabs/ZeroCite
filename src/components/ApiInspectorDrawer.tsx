"use client";

import { useEffect, useRef } from "react";
import { X, ShieldCheck, Database, Cpu } from "lucide-react";
import type { SurfaceExecutionMeta } from "@/lib/geo/types";

interface ApiInspectorDrawerProps {
  id: string;
  open: boolean;
  onClose: () => void;
  surfacesMeta: SurfaceExecutionMeta[];
  totalCredits: number;
  savedCredits: number;
  mode: "cached" | "live";
  sessionLogs: Array<{
    id: number;
    endpoint: string;
    cache_hit: number;
    estimated_credits: number;
    latency_ms: number;
    status_code: number;
    created_at: number;
  }>;
}

export function ApiInspectorDrawer({
  id,
  open,
  onClose,
  surfacesMeta,
  totalCredits,
  savedCredits,
  mode,
  sessionLogs,
}: ApiInspectorDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleDialogClick(e: React.MouseEvent<HTMLDialogElement>) {
    if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id={id}
      aria-labelledby={`${id}-title`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={handleDialogClick}
      className="inspector-dialog"
    >
      <div className="flex h-dvh w-dvw justify-end">
        <div
          ref={sheetRef}
          className="flex h-full w-full max-w-xl flex-col border-l border-stone-200 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
            <div>
              <h2
                id={`${id}-title`}
                className="text-base font-semibold text-stone-900"
              >
                Scrapingdog API &amp; Credit Inspector
              </h2>
              <p className="text-xs text-stone-500">
                Server-side calls, SHA-256 Supabase cache hits &amp; 2-min TTL audit trail
              </p>
            </div>
            <button
              type="button"
              autoFocus
              onClick={onClose}
              aria-label="Close API inspector drawer"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 hover:text-stone-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wide text-stone-500">
                  Run Mode
                </div>
                <div className="mt-1 text-sm font-semibold text-stone-900">
                  {mode === "live" ? "Live API" : "Cached Demo"}
                </div>
              </div>
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wide text-stone-500">
                  Audit Credits
                </div>
                <div className="mt-1 text-sm font-semibold text-indigo-700">
                  {totalCredits} cr spent
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wide text-emerald-700">
                  Cache Saved
                </div>
                <div className="mt-1 text-sm font-semibold text-emerald-800">
                  {savedCredits} cr saved
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-3.5 text-xs text-stone-700">
              <div className="flex items-center gap-1.5 font-semibold text-stone-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Verified Security &amp; Cost Guards Active</span>
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-stone-600">
                <li><code>SCRAPINGDOG_API_KEY</code> read server-side only; stripped from cache hashes, logs, and <code>/account</code>.</li>
                <li><code>dynamic=false&amp;formats=markdown</code> enforced initially (1 cr), single fallback if &lt;400 chars.</li>
                <li>LinkedIn <code>type=profile</code> (50–100 cr) blocked; HTTP 4xx/5xx/202 never cached.</li>
              </ul>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Current Audit Surface Pipeline</span>
              </h3>
              <div className="overflow-hidden rounded-xl border border-stone-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 text-stone-600">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">Endpoint</th>
                      <th scope="col" className="px-3 py-2 font-medium">Status</th>
                      <th scope="col" className="px-3 py-2 font-medium">Credits</th>
                      <th scope="col" className="px-3 py-2 font-medium">Latency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {surfacesMeta.map((item, idx) => (
                      <tr key={`${item.surface}-${idx}`}>
                        <td className="px-3 py-2 font-mono text-[11px] text-stone-800">
                          {item.endpoint}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              item.status === "OK"
                                ? "bg-emerald-50 text-emerald-700"
                                : item.status === "NOT_PRESENT"
                                  ? "bg-stone-100 text-stone-600"
                                  : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {item.status} ({item.httpStatus})
                          </span>
                        </td>
                        <td className="px-3 py-2 text-stone-700">
                          {item.cacheHit ? "0 (cached)" : `${item.estimatedCredits} cr`}
                        </td>
                        <td className="px-3 py-2 text-stone-600">{item.latencyMs}ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Supabase Credit Audit Log (Recent Live/Cached Calls)</span>
              </h3>
              {sessionLogs.length === 0 ? (
                <p className="rounded-xl border border-dashed border-stone-200 p-4 text-xs text-stone-500">
                  No Supabase telemetry rows recorded yet in this session — switch to Live Run with an API key to inspect upstream responses.
                </p>
              ) : (
                <div className="overflow-hidden rounded-xl border border-stone-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 text-stone-600">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-medium">Endpoint</th>
                        <th scope="col" className="px-3 py-2 font-medium">Cache</th>
                        <th scope="col" className="px-3 py-2 font-medium">Credits</th>
                        <th scope="col" className="px-3 py-2 font-medium">HTTP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {sessionLogs.slice(0, 15).map((log) => (
                        <tr key={log.id}>
                          <td className="px-3 py-2 font-mono text-[11px] text-stone-800">
                            {log.endpoint}
                          </td>
                          <td className="px-3 py-2">
                            {log.cache_hit ? (
                              <span className="font-medium text-emerald-700">HIT</span>
                            ) : (
                              <span className="text-stone-600">MISS</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-stone-700">
                            {log.estimated_credits}
                          </td>
                          <td className="px-3 py-2 text-stone-600">
                            {log.status_code} · {log.latency_ms}ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
