"use client";

import { Swords, ShoppingBag, Sparkles, ExternalLink, AlertCircle } from "lucide-react";
import type { AuditReportPayload } from "@/lib/geo/types";

interface RivalProductTabProps {
  report: AuditReportPayload;
}

export function RivalProductTab({ report }: RivalProductTabProps) {
  const rival = report.rivalScorecard;

  return (
    <div className="space-y-6">
      {/* Rival Citation Battle */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div className="flex items-center gap-2">
            <Swords className="h-4 w-4 text-indigo-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-stone-900">
              Head-to-Head Rival Citation Battle
            </h2>
          </div>
          {rival && rival.stolenSurfaces.length > 0 && (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-800">
              Rival Stole {rival.stolenSurfaces.length} AI Surface
              {rival.stolenSurfaces.length > 1 ? "s" : ""}:{" "}
              {rival.stolenSurfaces.join(", ")}
            </span>
          )}
        </div>

        {!rival ? (
          <p className="mt-4 text-xs text-stone-600">
            Enter a <strong>Competitor Domain</strong> in the control bar above to compare organic ranking vs AI citation share-of-voice side by side.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                  Target Domain
                </div>
                <div className="mt-1 text-lg font-semibold text-stone-900">
                  {rival.targetDomain}
                </div>
                <div className="mt-1 text-xs text-stone-700">
                  Organic:{" "}
                  <strong>
                    {rival.targetOrganicRank ? `#${rival.targetOrganicRank}` : "Not Top 10"}
                  </strong>{" "}
                  · AI Citations: <strong>{rival.targetAiHits} / 3</strong>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                  Competitor Domain
                </div>
                <div className="mt-1 text-lg font-semibold text-stone-900">
                  {rival.competitorDomain}
                </div>
                <div className="mt-1 text-xs text-stone-700">
                  Organic:{" "}
                  <strong>
                    {rival.competitorOrganicRank
                      ? `#${rival.competitorOrganicRank}`
                      : "Not Top 10"}
                  </strong>{" "}
                  · AI Citations: <strong>{rival.competitorAiHits} / 3</strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
              {rival.surfaces.map((item) => (
                <div
                  key={item.surface}
                  className="rounded-xl border border-stone-200 bg-stone-50/60 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-stone-800">
                      {item.surface}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        item.winner === "target"
                          ? "bg-emerald-100 text-emerald-800"
                          : item.winner === "competitor"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-stone-200 text-stone-700"
                      }`}
                    >
                      {item.winner === "target"
                        ? "Target"
                        : item.winner === "competitor"
                          ? "Rival"
                          : item.winner === "tie"
                            ? "Tie"
                            : "None"}
                    </span>
                  </div>
                  <dl className="mt-2 space-y-1 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-stone-500">Target:</dt>
                      <dd className="font-medium text-stone-800">{item.targetWins}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-stone-500">Rival:</dt>
                      <dd className="font-medium text-stone-800">
                        {item.competitorWins}
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Product & AI Shopping Visibility Strip */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-stone-900">
              Product &amp; Seller AI Visibility Strip (<code>ai_mode.shopping_results</code> + <code>inline_shopping</code>)
            </h2>
          </div>
          <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium text-stone-600">
            0 Extra Scrapingdog Credits
          </span>
        </div>

        {report.shoppingOffers.length === 0 ? (
          <p className="mt-4 text-xs text-stone-600">
            No commercial product cards were triggered by Google AI Mode or inline shopping for this SaaS/developer query. Try preset #2 (<strong>&ldquo;best whey protein under 3000 in India&rdquo;</strong>) to inspect Product &amp; Offer schema diagnostics.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {report.shoppingOffers.map((offer, idx) => (
              <div
                key={`${offer.title}-${idx}`}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-stone-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-stone-700">
                      {offer.surface === "google_ai_mode"
                        ? "AI Mode Shopping"
                        : "SERP Inline"}
                    </span>
                    <span className="text-sm font-semibold text-stone-900">
                      {offer.price}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-stone-900">
                    {offer.title}
                  </h3>
                  <p className="mt-1 text-xs text-stone-600">
                    Merchant: <strong>{offer.source}</strong>
                    {offer.rating ? ` · ${offer.rating}★ (${offer.reviews ?? "?"})` : ""}
                  </p>
                </div>

                <div className="mt-3 border-t border-stone-200 pt-2.5">
                  {offer.missingAttributes.length > 0 ? (
                    <div className="flex items-start gap-1.5 text-[11px] text-amber-800">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Missing schema: {offer.missingAttributes.join(", ")}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] font-medium text-emerald-700">
                      Price, rating &amp; review attributes present
                    </div>
                  )}
                  {offer.link && (
                    <a
                      href={offer.link}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline"
                    >
                      <span>Inspect listing</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Captured AI Surface Answers */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-stone-900">
            Extracted AI Engine Answers Across Surfaces
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <AnswerCard
            title="Google AI Overview"
            body={report.aiOverviewAnswer}
            emptyLabel="AI Overview not present for this query."
          />
          <AnswerCard
            title="Google AI Mode"
            body={report.aiModeAnswer}
            emptyLabel="No AI Mode text blocks extracted."
          />
          <AnswerCard
            title="ChatGPT (conversation[])"
            body={report.chatGptAnswer}
            emptyLabel="No ChatGPT assistant response captured."
          />
        </div>
      </section>
    </div>
  );
}

function AnswerCard({
  title,
  body,
  emptyLabel,
}: {
  title: string;
  body: string;
  emptyLabel: string;
}) {
  return (
    <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-600">
        {title}
      </h3>
      <div className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-stone-800">
        {body || <span className="text-stone-400">{emptyLabel}</span>}
      </div>
    </div>
  );
}
