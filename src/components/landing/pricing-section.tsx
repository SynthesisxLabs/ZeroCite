import Link from "next/link";
import { Check } from "lucide-react";

const PLANS = [
  {
    name: "ZeroCite Free",
    price: "₹0",
    period: "/ month · MIT Core",
    description:
      "Try 5 cached GEO audits/month or self-host with your own Scrapingdog key and Supabase SHA-256 cache.",
    features: [
      "Full 4-Surface Divergence Matrix",
      "Native Google, AI Mode & ChatGPT Previews",
      "6-Signal Diff & Markdown / JSON Exports",
      "Self-host ready with Scrapingdog API key",
    ],
    cta: "Open Workbench",
    href: "/audit",
    highlighted: false,
  },
  {
    name: "ZeroCite Pro",
    price: "₹1,999",
    period: "/ month · 2,000 cr",
    description:
      "Managed cloud workbench (~54 live audits/mo) with Supabase workspace history, Cursor rules & Razorpay billing.",
    features: [
      "Everything in Free + Live 4-Surface Runs",
      "2,000 Scrapingdog credits/month included",
      "Cursor .mdc, Claude Code & PDF / CSV exports",
      "Priority multi-region (IN / US / UK) audits",
    ],
    cta: "Sign In for Pro",
    href: "/login?next=/audit",
    highlighted: true,
  },
  {
    name: "ZeroCite Agency",
    price: "₹7,999",
    period: "/ month · 10,000 cr",
    description:
      "Multi-domain rival tracking (~270 live audits/mo), scheduled citation monitors, and zc_live_* API keys.",
    features: [
      "10,000 Scrapingdog credits/month included",
      "Multi-workspace teams & API key management",
      "Scheduled daily / cron citation monitors",
      "Studio URL Scraper & AI Media telemetry",
    ],
    cta: "Open Team Workspace",
    href: "/login?next=/dashboard",
    highlighted: false,
  },
];

export function PricingSection() {
  return (
    <section id="pricing" className="w-full bg-white py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#c2410c]">
            Transparent Economics
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-[#1a0e08] sm:text-4xl">
            Open-source core. Ready for teams.
          </h2>
          <p className="mt-3 text-sm text-[#5c4a40]">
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
                  ? "border-[#ff5b14] bg-[#fff7f1]"
                  : "border-[#1a0e08]/10 bg-[#f8f4ee]/60"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#1a0e08]">
                    {plan.name.startsWith("ZeroCite ") ? (
                      <>
                        <span className="zerocite-gradient-text">ZeroCite</span>{" "}
                        {plan.name.slice("ZeroCite ".length)}
                      </>
                    ) : (
                      plan.name
                    )}
                  </h3>
                  {plan.highlighted && (
                    <span className="rounded-full bg-[#ff5b14] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      Recommended
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-semibold text-[#1a0e08] tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-xs text-[#5c4a40]">{plan.period}</span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#5c4a40]">
                  {plan.description}
                </p>

                <ul className="mt-5 space-y-2.5 border-t border-[#1a0e08]/10 pt-5">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2 text-xs text-[#1a0e08]"
                    >
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c2410c]"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={plan.href}
                className={`mt-6 w-full ${
                  plan.highlighted
                    ? "ts-btn ts-btn-dark"
                    : "ts-btn ts-btn-light"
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
