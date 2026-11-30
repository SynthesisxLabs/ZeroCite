const SURFACES = [
  {
    index: "01",
    tag: "SERP Baseline",
    badge: "G",
    badgeBg: "#4285F4",
    name: "Google Organic",
    description:
      "Finds your target URL rank and establishes the top-10 organic baseline.",
    highlight: false,
  },
  {
    index: "02",
    tag: "Inline Summary",
    badge: "AI",
    badgeBg: "#34A853",
    name: "Google AI Overview",
    description:
      "Extracts cited domains from inline AI summaries and flags target omissions.",
    highlight: false,
  },
  {
    index: "03",
    tag: "Conversational",
    badge: "✦",
    badgeBg: "#8B5CF6",
    name: "Google AI Mode",
    description:
      "Captures conversational source cards, cited passages, and rival products.",
    highlight: false,
  },
  {
    index: "04",
    tag: "LLM Search",
    badge: "GP",
    badgeBg: "#1a1a1a",
    name: "ChatGPT",
    description:
      "Checks live web-search citations to see which competitors get attributed.",
    highlight: true,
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

      {/* Dark browser-chrome frame */}
      <div className="mt-10 overflow-hidden rounded-[20px] bg-[#111111] shadow-[0_32px_80px_rgba(0,0,0,0.45)]">
        {/* Browser chrome top bar */}
        <div className="flex items-center gap-2 border-b border-white/[0.07] px-5 py-3.5">
          <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
          <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
          <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          <div className="mx-auto rounded-md bg-white/[0.07] px-10 py-1 text-[11px] text-white/30">
            zerocite.com / audit
          </div>
        </div>

        {/* Fanned card deck area */}
        <div className="relative flex min-h-[340px] items-end justify-center px-6 pb-10 pt-14">
          {SURFACES.map((surface, i) => {
            // Rotation and translation for the fan effect
            const rotations = [-12, -5, 3, 0];
            const translateX = [-80, -38, 10, 0];
            const translateY = [24, 10, 4, 0];
            const zIndexes = [1, 2, 3, 4];
            const rot = rotations[i];
            const tx = translateX[i];
            const ty = translateY[i];
            const zi = zIndexes[i];

            return (
              <div
                key={surface.name}
                className="absolute bottom-10 w-[200px]"
                style={{
                  transform: `rotate(${rot}deg) translateX(${tx}px) translateY(${ty}px)`,
                  zIndex: zi,
                  left: "50%",
                  marginLeft: "-100px",
                  transformOrigin: "bottom center",
                }}
              >
                <div
                  className={`flex h-[270px] w-[200px] flex-col rounded-[18px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] ${
                    surface.highlight
                      ? "bg-[#ff5b14] text-white"
                      : "bg-white text-[#1a0e08]"
                  }`}
                >
                  {/* Badge */}
                  <div className="flex items-start justify-between">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[13px] font-bold text-white shadow-sm"
                      style={{ backgroundColor: surface.badgeBg }}
                    >
                      {surface.badge}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${
                        surface.highlight
                          ? "bg-white/20 text-white"
                          : "bg-[#f8f4ee] text-[#7a2306]"
                      }`}
                    >
                      {surface.tag}
                    </span>
                  </div>

                  {/* Name */}
                  <h3
                    className={`mt-4 text-[17px] font-semibold leading-tight tracking-[-0.02em] ${
                      surface.highlight ? "text-white" : "text-[#1a0e08]"
                    }`}
                  >
                    {surface.name}
                  </h3>

                  {/* Dotted divider */}
                  <div
                    className={`mt-4 border-t border-dashed ${
                      surface.highlight ? "border-white/30" : "border-[#1a0e08]/15"
                    }`}
                  />

                  {/* Description */}
                  <p
                    className={`mt-3 text-[12px] leading-relaxed ${
                      surface.highlight ? "text-white/85" : "text-[#57443a]"
                    }`}
                  >
                    {surface.description}
                  </p>

                  {/* Index number at bottom */}
                  <div className="mt-auto">
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        surface.highlight ? "text-white/50" : "text-[#1a0e08]/30"
                      }`}
                    >
                      {surface.index}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
