import {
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
  },
  {
    icon: ShoppingBag,
    title: "E-Commerce & Sellers",
    description:
      "Inspect AI Mode shopping_results and generate compliant Product, Offer, and AggregateRating JSON-LD.",
  },
  {
    icon: Swords,
    title: "Competitive Intelligence",
    description:
      "Run head-to-head Rival Citation Battles to prove where lower-ranked competitors steal AI share of voice.",
  },
  {
    icon: Code2,
    title: "DevTools & API Teams",
    description:
      "Hand ready-to-paste Cursor and Claude Code prompts directly to engineers to patch MDX and docs pages.",
  },
  {
    icon: Users,
    title: "Content & Editorial",
    description:
      "Spot Reddit and Quora consensus hijackers and align H2/H3 headings with live People Also Ask fan-outs.",
  },
  {
    icon: Building2,
    title: "SEO & GEO Agencies",
    description:
      "Export clean PDF, Markdown, and structured JSON audit dossiers in one click with transparent credit logs.",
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

        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {AUDIENCES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-[#1a0e08]/10 bg-white p-5 transition hover:border-[#1a0e08]/20"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff2e8] text-[#c2410c]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-semibold text-[#1a0e08]">
                    {item.title}
                  </h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#5c4a40]">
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
