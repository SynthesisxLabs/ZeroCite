import Link from "next/link";
import { Check } from "lucide-react";

const PLANS = [
  {
    name: "Open-Source Self-Host",
    price: "$0",
    period: "MIT License",
    description:
      "Run locally with your own Scrapingdog API key and SQLite SHA-256 cache.",
    features: [
      "Full 4-Surface Divergence Matrix",
      "Native Google, AI Mode & ChatGPT Previews",
      "6-Signal Diff & Cursor/Claude Code Prompt",
      "PDF, Markdown & JSON Exports",
    ],
    cta: "Launch Local Workbench",
    href: "/audit",
    highlighted: false,
  },
  {
    name: "ZeroCite Pro",
    price: "$49",
    period: "/ month",
    description:
      "Managed cloud workbench with persistent history, scheduled re-audits, and credit packs.",
    features: [
      "Everything in Open-Source",
      "Managed Scrapingdog & Media Studio credits",
      "Supabase audit history & trend tracking",
      "Priority multi-region (IN / US / UK) runs",
    ],
    cta: "Try Interactive Demo",
    href: "/audit",
    highlighted: true,
  },
  {
    name: "Agency & Team",
    price: "$149",
    period: "/ month",
    description:
      "Multi-domain rival tracking, white-label PDF reports, and team workspaces.",
    features: [
      "Unlimited client domain workspaces",
      "Automated weekly citation alerts",
      "Batch CSV & API access",
      "Dedicated onboarding & SLA",
    ],
    cta: "Open Workbench",
    href: "/audit",
    highlighted: false,
  },
];

export function PricingSection() {
  return (
    <section id="pricing" className="w-full bg-white py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#4f46e5]">
            Transparent Economics
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#1a0e08] sm:text-4xl">
            Open-source core. Ready for teams.
          </h2>
          <p className="mt-3 text-sm text-[#525252]">
            A full uncached 4-surface audit costs just ~32–37 Scrapingdog credits
            (&lt; ₹0.60/audit on Lite plans).
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-2xl border p-6 ${
                plan.highlighted
                  ? "border-[#4f46e5] bg-[#eef2ff]/25"
                  : "border-[#e4e4e7] bg-[#fafafa]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#1a0e08]">
                    {plan.name}
                  </h3>
                  {plan.highlighted && (
                    <span className="rounded-full bg-[#4f46e5] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      Recommended
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-semibold text-[#1a0e08] tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-xs text-[#71717a]">{plan.period}</span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#525252]">
                  {plan.description}
                </p>

                <ul className="mt-5 space-y-2.5 border-t border-[#e4e4e7] pt-5">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2 text-xs text-[#18181b]"
                    >
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#047857]"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={plan.href}
                className={`mt-6 inline-flex min-h-[40px] w-full items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  plan.highlighted
                    ? "bg-[#4f46e5] text-white hover:bg-indigo-700"
                    : "border border-[#e4e4e7] bg-white text-[#18181b] hover:bg-[#f4f4f5]"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
