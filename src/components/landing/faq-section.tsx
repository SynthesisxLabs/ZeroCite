const FAQS = [
  {
    q: "Why does a #1 Google organic page still get 0 AI citations?",
    a: "AI Overviews, Google AI Mode, and ChatGPT retrieve self-contained answer blocks, comparison tables, concrete metrics, and community consensus (Reddit/Quora) rather than classic PageRank signals.",
  },
  {
    q: "How many Scrapingdog credits does one Live Run consume?",
    a: "A full uncached 4-surface audit (Google Organic, AI Overview, AI Mode, ChatGPT, and 2 static Markdown scrapes) uses ~32–37 credits. Repeat runs hit the SHA-256 Supabase Postgres cache at 0 credits.",
  },
  {
    q: "Do I need an OpenAI or Anthropic API key to run the 6-Signal Diff?",
    a: (
      <>
        No. <span className="zerocite-gradient-text font-semibold">ZeroCite</span> scores scraped Markdown deterministically in &lt;10ms using rules calibrated on GEO-bench (arXiv:2311.09735) with zero external LLM key required.
      </>
    ),
  },
  {
    q: "How does the Cursor / Claude Code Agent Prompt work?",
    a: (
      <>
        After scoring your page, <span className="zerocite-gradient-text font-semibold">ZeroCite</span> compiles the target URL, score gap (X/6 -&gt; 6/6), missing signals, uncovered People Also Ask questions, Markdown patch, and Schema.org JSON-LD into one copyable prompt.
      </>
    ),
  },
  {
    q: "Can I preview Google All, AI Mode, and ChatGPT separately?",
    a: "Yes. The SERP & AI Preview lens reconstructs Google All (with AI Overview inline), Google AI Mode’s 2-column reference layout, and a clean ChatGPT conversation view.",
  },
  {
    q: "Can I export audit reports for clients or teammates?",
    a: "Yes. From the persistent Lens Bar you can export a print-ready PDF dossier, a full Markdown (.md) report, or structured Audit JSON in one click.",
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="paper-grain-surface w-full py-24">
      <div className="paper-grain-overlay" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6">
        <h2 className="text-center text-3xl font-semibold tracking-[-0.035em] text-[#1a0e08] sm:text-4xl">
          Common questions
        </h2>

        <div className="mt-10 grid grid-cols-1 divide-y divide-[#1a0e08]/10 overflow-hidden rounded-2xl border border-[#1a0e08]/10 bg-white shadow-[0_10px_32px_-18px_rgba(20,10,5,0.14)] md:grid-cols-2 md:divide-x">
          {FAQS.map((item) => (
            <div key={item.q} className="p-7">
              <h3 className="text-[16.5px] leading-snug font-semibold tracking-[-0.02em] text-[#1a0e08]">
                {item.q}
              </h3>
              <p className="mt-2 text-[14.5px] leading-[1.58] text-[#5c4a40]">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
