"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "Why does a #1 Google organic page still get 0 AI citations?",
    a: "AI Overviews, Google AI Mode, and ChatGPT retrieve self-contained answer blocks, comparison tables, concrete metrics, and community consensus (Reddit/Quora) rather than classic PageRank signals.",
  },
  {
    q: "How many Scrapingdog credits does one Live Run consume?",
    a: "A full uncached 4-surface audit (Google Organic, AI Overview, AI Mode, ChatGPT, and 2 static Markdown scrapes) uses ~32–37 credits. Repeat runs hit the SHA-256 SQLite cache at 0 credits.",
  },
  {
    q: "Do I need an OpenAI or Anthropic API key to run the 6-Signal Diff?",
    a: "No. ZeroCite scores scraped Markdown deterministically in <10ms using rules calibrated on GEO-bench (arXiv:2311.09735) with zero external LLM key required.",
  },
  {
    q: "How does the Cursor / Claude Code Agent Prompt work?",
    a: "After scoring your page, ZeroCite compiles the target URL, score gap (X/6 -> 6/6), missing signals, uncovered People Also Ask questions, Markdown patch, and Schema.org JSON-LD into one copyable prompt.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="paper-grain-surface w-full py-24">
      <div className="paper-grain-overlay" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-3xl px-4 sm:px-6">
        <div className="text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#c2410c]">
            FAQ
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-[#1a0e08]">
            Common questions
          </h2>
        </div>

        <div className="mt-10 divide-y divide-[#1a0e08]/10 rounded-2xl border border-[#1a0e08]/10 bg-white">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q} className="p-5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-[#1a0e08]"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#5c4a40] transition-transform duration-150 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-xs leading-relaxed text-[#5c4a40] sm:text-sm">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
