const BENCHMARKS = [
  {
    value: "~11%",
    label: "ChatGPT vs. Perplexity Overlap",
    note: "Profound / 5WPR Index",
  },
  {
    value: "≤38%",
    label: "Organic Top-10 in AI Overviews",
    note: "Down from 76.1% in 2025",
  },
  {
    value: "6",
    label: "Deterministic GEO Signals",
    note: "arXiv:2311.09735 rubric",
  },
  {
    value: "~32–37",
    label: "Credits Per Full Audit",
    note: "4 surfaces + 2 URL scrapes",
  },
];

export function GeoBenchmarks() {
  return (
    <section
      id="benchmarks"
      className="relative z-10 mx-auto max-w-6xl px-4 py-14 sm:px-6"
    >
      <div className="text-center">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#4f46e5]">
          Empirical GEO Reality
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1a0e08] sm:text-3xl">
          Blue links no longer guarantee AI attribution
        </h2>
      </div>

      <div className="mt-8 grid grid-cols-1 divide-y divide-[#e4e4e7] rounded-2xl border border-[#e4e4e7] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        {BENCHMARKS.map((stat) => (
          <div key={stat.label} className="p-6 text-center">
            <div className="font-mono text-3xl font-semibold tracking-tight text-[#1a0e08] tabular-nums">
              {stat.value}
            </div>
            <div className="mt-1.5 text-xs font-semibold text-[#1a0e08]">
              {stat.label}
            </div>
            <div className="mt-1 text-[11px] text-[#71717a]">{stat.note}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
