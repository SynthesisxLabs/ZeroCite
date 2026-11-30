import {
  ArrowUpRight,
  BarChart3,
  Building2,
  Code2,
  ShoppingBag,
  Swords,
  Users,
} from "lucide-react";

const AUDIENCES = [
  {
    icon: BarChart3,
    title: "SaaS Growth Leads",
    description:
      "Turn #1–#3 Google rankings that get skipped by ChatGPT and AI Mode into cited comparison leads.",
    span: "md:col-span-3 lg:col-span-5 lg:row-span-2",
    featured: true,
  },
  {
    icon: ShoppingBag,
    title: "E-Commerce & Sellers",
    description:
      "Inspect AI Mode shopping_results and generate compliant Product, Offer, and AggregateRating JSON-LD.",
    span: "md:col-span-3 lg:col-span-7 lg:row-span-1",
  },
  {
    icon: Swords,
    title: "Competitive Intelligence",
    description:
      "Run head-to-head Rival Citation Battles to prove where lower-ranked competitors steal AI share of voice.",
    span: "md:col-span-2 lg:col-span-3 lg:row-span-1",
  },
  {
    icon: Code2,
    title: "DevTools & API Teams",
    description:
      "Hand ready-to-paste Cursor and Claude Code prompts directly to engineers to patch MDX and docs pages.",
    span: "md:col-span-4 lg:col-span-4 lg:row-span-1",
  },
  {
    icon: Users,
    title: "Content & Editorial",
    description:
      "Spot Reddit and Quora consensus hijackers and align H2/H3 headings with live People Also Ask fan-outs.",
    span: "md:col-span-4 lg:col-span-7 lg:row-span-1",
  },
  {
    icon: Building2,
    title: "SEO & GEO Agencies",
    description:
      "Export clean PDF, Markdown, and structured JSON audit dossiers in one click with transparent credit logs.",
    span: "md:col-span-2 lg:col-span-5 lg:row-span-1",
  },
];

export function AudienceGrid() {
  return (
    <section id="audience" className="paper-grain-surface w-full py-24">
      <div className="paper-grain-overlay" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#c2410c]">
            Built For Modern Search Teams
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-[#1a0e08] sm:text-4xl">
            Every team fighting for AI citations
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-6 lg:grid-cols-12 lg:auto-rows-[minmax(132px,auto)]">
          {AUDIENCES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className={`${item.span} flex flex-col justify-between rounded-2xl border border-[#1a0e08]/10 bg-white p-5 transition hover:border-[#1a0e08]/20`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#fff2e8] text-[#c2410c]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-semibold text-[#1a0e08]">
                    {item.title}
                  </h3>
                </div>

                {item.featured && (
                  <div className="my-4 rounded-xl border border-[#1a0e08]/10 bg-[#faf6f0] p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-[#5c4a40]">Google Organic</span>
                      <span className="rounded-full bg-[#fff2e8] px-2 py-0.5 font-semibold text-[#c2410c]">
                        Rank #1
                      </span>
                    </div>
                    <div className="mt-2.5 space-y-1.5 border-t border-[#1a0e08]/10 pt-2.5 text-[11px] font-mono">
                      <div className="flex items-center justify-between text-[#5c4a40]">
                        <span>AI Overview</span>
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[#047857]">
                          Cited <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[#5c4a40]">
                        <span>Google AI Mode</span>
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[#047857]">
                          Cited <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[#5c4a40]">
                        <span>ChatGPT Search</span>
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[#047857]">
                          Cited <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <p className="mt-3 text-xs leading-relaxed text-[#5c4a40]">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
