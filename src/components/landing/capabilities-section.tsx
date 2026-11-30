import { Bot, Eye, Layers } from "lucide-react";

const CAPABILITIES = [
  {
    icon: Layers,
    title: "4-Surface Divergence Matrix",
    description:
      "Cross-tabulate Google Organic rank against Google AI Overview, AI Mode hidden references, and ChatGPT in one view—surfacing Paradox targets and Reddit/Quora hijackers.",
  },
  {
    icon: Eye,
    title: "Native SERP & AI Previews",
    description:
      "Inspect reconstructed Google All (with inline AI Overview), dedicated Google AI Mode, and ChatGPT conversation views with Target, Rival, and Forum badges overlaid.",
  },
  {
    icon: Bot,
    title: "6-Signal Diff & Agent Handoff",
    description:
      "Scrape only the top skipped and AI-cited URLs as Markdown, score 6 structural signals deterministically, and copy a ready-to-run Cursor / Claude Code fix prompt.",
  },
];

export function CapabilitiesSection() {
  return (
    <section id="capabilities" className="w-full bg-white py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#c2410c]">
            Diagnostic + Execution
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-[#1a0e08] sm:text-4xl">
            From attribution gap to production patch
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#5c4a40] sm:text-base">
            Legacy rank checkers stop at blue links. ZeroCite pinpoints the
            exact missing passage, table, or schema block and generates the fix.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="rounded-2xl border border-[#1a0e08]/10 bg-[#f8f4ee]/65 p-6 transition hover:border-[#1a0e08]/20"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1a0e08]/10 bg-white text-[#c2410c]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#1a0e08]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5c4a40]">
                  {item.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
