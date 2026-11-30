"use client";

import { AlertCircle, ExternalLink, ShoppingBag, Swords } from "lucide-react";
import type { AuditReportPayload } from "@/lib/geo/types";

export function RivalProductSection({ report }: { report: AuditReportPayload }) {
  const rival = report.rivalScorecard;
  const isAutoLeader = rival?.benchmarkMode === "auto_ai_leader";
  const isQueryDiscovery = rival?.benchmarkMode === "query_discovery";

  return (
    <section
      id="rival-shopping"
      className="print-break-avoid grid grid-cols-1 gap-4 lg:grid-cols-12"
    >
      {/* Head-to-Head Rival Battle */}
      <div className="rounded-xl border border-[#e4e4e7] bg-white p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] pb-3">
          <div className="flex items-center gap-2">
            <Swords className="h-4 w-4 text-[#4f46e5]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#18181b]">
              {isQueryDiscovery
                ? "Organic #1 vs AI Winner Citation Battle"
                : isAutoLeader
                  ? "Target vs Auto-Detected AI Leader"
                  : "Head-to-Head Rival Citation Battle"}
            </h2>
          </div>
          {rival && rival.stolenSurfaces.length > 0 && (
            <span className="rounded-full border border-rose-200 bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-medium text-[#be123c]">
              {isQueryDiscovery
                ? `AI Leader won ${rival.stolenSurfaces.length} surface${rival.stolenSurfaces.length > 1 ? "s" : ""}`
                : isAutoLeader
                  ? `Auto AI Leader holds ${rival.stolenSurfaces.length} surface${rival.stolenSurfaces.length > 1 ? "s" : ""}`
                  : `Rival stole ${rival.stolenSurfaces.length} AI surface${rival.stolenSurfaces.length > 1 ? "s" : ""}`}
            </span>
          )}
        </div>

        {!rival ? (
          <p className="mt-3 text-xs text-[#52525b]">
            Not enough citation variance across surfaces to benchmark two domains on this query yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-indigo-200 bg-[#eef2ff]/60 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#4338ca]">
                  {isQueryDiscovery ? "Discovered Organic #1 / Paradox" : "Target"}
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[#18181b]">
                  {rival.targetDomain}
                </div>
                <div className="mt-1 font-mono text-xs text-[#52525b] tabular-nums">
                  Organic:{" "}
                  <strong className="text-[#18181b]">
                    {rival.targetOrganicRank ? `#${rival.targetOrganicRank}` : "—"}
                  </strong>{" "}
                  · AI: <strong className="text-[#18181b]">{rival.targetAiHits}/3</strong>
                </div>
              </div>

              <div className="rounded-lg border border-amber-200 bg-[#fffbeb]/70 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#b45309]">
                  {isAutoLeader || isQueryDiscovery ? "Auto AI Winner" : "Rival"}
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[#18181b]">
                  {rival.competitorDomain}
                </div>
                <div className="mt-1 font-mono text-xs text-[#52525b] tabular-nums">
                  Organic:{" "}
                  <strong className="text-[#18181b]">
                    {rival.competitorOrganicRank
                      ? `#${rival.competitorOrganicRank}`
                      : "—"}
                  </strong>{" "}
                  · AI:{" "}
                  <strong className="text-[#18181b]">{rival.competitorAiHits}/3</strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {rival.surfaces.map((item) => (
                <div
                  key={item.surface}
                  className="rounded-lg border border-[#e4e4e7] bg-[#fafafa] p-2.5"
                >
                  <div className="text-[11px] font-semibold text-[#18181b]">
                    {item.surface}
                  </div>
                  <div className="mt-1.5 space-y-0.5 font-mono text-[11px] text-[#52525b] tabular-nums">
                    <div>T: {item.targetWins}</div>
                    <div>R: {item.competitorWins}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Product & AI Shopping Visibility Strip */}
      <div className="rounded-xl border border-[#e4e4e7] bg-white p-5 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] pb-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[#047857]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#18181b]">
              AI Shopping Visibility
            </h2>
          </div>
          <span className="rounded-md bg-[#f4f4f5] px-2 py-0.5 font-mono text-[10px] font-medium text-[#52525b]">
            0 extra cr
          </span>
        </div>

        {report.shoppingOffers.length === 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-[#52525b]">
            No commercial product cards triggered for this query. Try Preset #2 (
            <strong>&ldquo;best whey protein under 3000 in India&rdquo;</strong>) to
            inspect <code>Product</code> / <code>Offer</code> schema diagnostics.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {report.shoppingOffers.slice(0, 4).map((offer, idx) => (
              <li
                key={`${offer.title}-${idx}`}
                className="rounded-lg border border-[#e4e4e7] bg-[#fafafa] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#18181b]">
                      {offer.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#52525b]">
                      {offer.source}
                      {offer.rating ? ` · ${offer.rating}★` : ""}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[#18181b] tabular-nums">
                    {offer.price}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e4e7] pt-2">
                  {offer.missingAttributes.length > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#b45309]">
                      <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Missing: {offer.missingAttributes.join(", ")}</span>
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium text-[#047857]">
                      Offer &amp; rating present
                    </span>
                  )}

                  {offer.link && (
                    <a
                      href={offer.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4f46e5] hover:underline"
                    >
                      <span>Listing</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
