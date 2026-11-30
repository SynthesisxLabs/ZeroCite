const SURFACES = [
  {
    index: "01",
    tag: "SERP Baseline",
    name: "Google Organic",
    description:
      "Finds your target URL rank and establishes the top-10 organic baseline.",
  },
  {
    index: "02",
    tag: "Inline Summary",
    name: "Google AI Overview",
    description:
      "Extracts cited domains from inline AI summaries and flags target omissions.",
  },
  {
    index: "03",
    tag: "Conversational",
    name: "Google AI Mode",
    description:
      "Captures conversational source cards, cited passages, and rival products.",
  },
  {
    index: "04",
    tag: "LLM Search",
    name: "ChatGPT",
    description:
      "Checks live web-search citations to see which competitors get attributed.",
  },
];

export function GeoBenchmarks() {
  return (
    <section
      id="benchmarks"
      className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6"
    >
      <div className="text-center">
        <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#7a2306]">
          4 Discovery Surfaces
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-[#1a0e08] sm:text-4xl">
          Every audit checks four surfaces in one run
        </h2>
      </div>

      <div className="mt-8 grid grid-cols-1 divide-y divide-[#1a0e08]/10 rounded-[24px] border border-[#1a0e08]/10 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        {SURFACES.map((surface) => (
          <div key={surface.name} className="p-6 text-left">
            <div className="flex items-center justify-between font-mono text-[11px] text-[#7a2306]">
              <span>{surface.index}</span>
              <span>{surface.tag}</span>
            </div>
            <h3 className="mt-3 text-base font-semibold tracking-[-0.02em] text-[#1a0e08]">
              {surface.name}
            </h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#57443a]">
              {surface.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
