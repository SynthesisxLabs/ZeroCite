"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Hook: returns true once the element has entered the viewport */
function useInView(threshold = 0.25) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          obs.disconnect(); // fire once
        }
      },
      { threshold },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, inView };
}

/**
 * SlideText – wraps the text panel of a feature card.
 * dir="right"  → text starts off-screen to the right, slides left into place  (image is on LEFT)
 * dir="left"   → text starts off-screen to the left,  slides right into place (image is on RIGHT)
 */
function SlideText({
  dir,
  children,
  className = "",
}: {
  dir: "left" | "right";
  children: React.ReactNode;
  className?: string;
}) {
  const { ref, inView } = useInView(0.2);
  const offset = dir === "right" ? "60px" : "-60px";

  return (
    <div
      ref={ref}
      className={className}
      style={{
        transform: inView ? "translateX(0)" : `translateX(${offset})`,
        opacity: inView ? 1 : 0,
        transition: inView
          ? "transform 1.2s 0.5s cubic-bezier(0.22, 1, 0.36, 1), opacity 1s 0.5s ease"
          : "none",
      }}
    >
      {children}
    </div>
  );
}

export function CapabilitiesSection() {
  return (
    <section id="capabilities" className="w-full bg-[#f8f4ee] py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-[-0.035em] text-[#1a0e08] sm:text-5xl">
            How <span className="zerocite-gradient-text">ZeroCite</span> works
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#5c4a40] sm:text-[17px]">
            Legacy rank checkers stop at blue links.{" "}
            <span className="zerocite-gradient-text font-semibold">ZeroCite</span>{" "}
            audits four live AI discovery surfaces, previews what users actually
            see, and writes the fix.
          </p>
        </div>

        <div className="mt-12 space-y-7">
          {/* Card 1: art LEFT → text slides from RIGHT */}
          <article className="ts-feature">
            <div className="ts-feature-art">
              <div className="ts-frag p-4">
                <div className="flex items-center justify-between border-b border-[#1a0e08]/10 pb-2.5">
                  <span className="text-xs font-semibold text-[#1a0e08]">
                    4-Surface Divergence Matrix
                  </span>
                  <span className="rounded-full bg-[#fff1f2] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#be123c]">
                    Paradox Found
                  </span>
                </div>
                <div className="mt-3 space-y-2 font-mono text-[11px]">
                  <div className="flex items-center justify-between rounded-lg bg-[#f8f4ee] px-3 py-2">
                    <span className="font-semibold text-[#1a0e08]">
                      razorpay.com
                    </span>
                    <span className="text-[#5c4a40]">#1 Org</span>
                    <span className="inline-flex items-center gap-1 text-[#be123c]">
                      <XCircle className="h-3 w-3" /> 0/3 AI
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#1a0e08]/10 px-3 py-2">
                    <span className="font-semibold text-[#1a0e08]">
                      cashfree.com
                    </span>
                    <span className="text-[#5c4a40]">#4 Org</span>
                    <span className="inline-flex items-center gap-1 text-[#047857]">
                      <CheckCircle2 className="h-3 w-3" /> 3/3 AI
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#1a0e08]/10 px-3 py-2">
                    <span className="font-semibold text-[#1a0e08]">
                      reddit.com
                    </span>
                    <span className="text-[#5c4a40]">#6 Org</span>
                    <span className="rounded bg-[#fff7ed] px-1.5 py-0.5 text-[10px] font-semibold text-[#c2410c]">
                      Forum
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* art is LEFT → text comes from RIGHT */}
            <SlideText dir="right" className="flex flex-col justify-center p-7 sm:p-12">
              <h3 className="text-2xl font-semibold tracking-[-0.03em] text-[#1a0e08] sm:text-3xl">
                Spot #1 organic pages skipped by AI search
              </h3>
              <p className="mt-3.5 text-sm leading-relaxed text-[#5c4a40] sm:text-base">
                Cross-tabulates Google Organic rank against AI Overview, Google
                AI Mode hidden references, and ChatGPT—automatically flagging
                Reddit and Quora consensus hijackers.
              </p>
              <div className="mt-6">
                <Link href="/audit" className="ts-btn ts-btn-dark">
                  <span>Inspect live matrix</span>
                  <ArrowRight className="arrow h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </SlideText>
          </article>

          {/* Card 2: art RIGHT (is-flip) → text slides from LEFT */}
          <article className="ts-feature is-flip">
            <div className="ts-feature-art is-dark">
              <div className="ts-frag bg-[#1f120b] p-4 text-[#fff6ef]">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#ffc9a3]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>AI Overview · Google All</span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#fff0e4]/85">
                  For Indian startups in 2026,{" "}
                  <mark className="rounded bg-[#ff5b14]/30 px-1 text-white">
                    Cashfree and PayU
                  </mark>{" "}
                  lead on T+1 settlement{" "}
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">
                    cashfree.com +2
                  </span>
                </p>
                <div className="mt-3.5 inline-flex items-center gap-2 rounded-lg bg-[#be123c] px-3 py-1.5 text-[11px] font-medium text-white">
                  <span className="font-mono font-semibold">razorpay.com</span>
                  <span>not cited in AI Overview</span>
                </div>
              </div>
            </div>

            {/* art is RIGHT (is-flip) → text comes from LEFT */}
            <SlideText dir="left" className="flex flex-col justify-center p-7 sm:p-12">
              <h3 className="text-2xl font-semibold tracking-[-0.03em] text-[#1a0e08] sm:text-3xl">
                Verify inside native Google &amp; ChatGPT previews
              </h3>
              <p className="mt-3.5 text-sm leading-relaxed text-[#5c4a40] sm:text-base">
                Switch effortlessly between reconstructed Google All (with
                inline AI Overview), Google AI Mode, and ChatGPT conversation
                views—zero extra API calls.
              </p>
            </SlideText>
          </article>

          {/* Card 3: art LEFT → text slides from RIGHT */}
          <article className="ts-feature">
            <div className="ts-feature-art">
              <div className="ts-frag p-4">
                <div className="flex items-center justify-between border-b border-[#1a0e08]/10 pb-2.5">
                  <span className="text-xs font-semibold text-[#1a0e08]">
                    6-Signal Passage Diff
                  </span>
                  <span className="rounded-full bg-[#ecfdf5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#047857]">
                    2/6 &rarr; 6/6
                  </span>
                </div>
                <div className="mt-3 space-y-2 text-xs text-[#5c4a40]">
                  <div className="flex items-center justify-between">
                    <span>Direct-Answer Lead</span>
                    <span className="font-mono text-[#047857]">+1</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Markdown Comparison Table</span>
                    <span className="font-mono text-[#047857]">+1</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Schema.org JSON-LD</span>
                    <span className="font-mono text-[#047857]">+1</span>
                  </div>
                </div>
                <div className="mt-3.5 rounded-xl bg-[#140a05] px-3 py-2 font-mono text-[11px] text-[#fff0e4]">
                  $ Copy prompt for Cursor / Claude Code
                </div>
              </div>
            </div>

            {/* art is LEFT → text comes from RIGHT */}
            <SlideText dir="right" className="flex flex-col justify-center p-7 sm:p-12">
              <h3 className="text-2xl font-semibold tracking-[-0.03em] text-[#1a0e08] sm:text-3xl">
                Ship deterministic Markdown &amp; Agent fixes
              </h3>
              <p className="mt-3.5 text-sm leading-relaxed text-[#5c4a40] sm:text-base">
                Scrapes only the top skipped and AI-cited URLs (`1 cr` each),
                scores 6 GEO signals locally, and outputs a 1-click prompt for
                Cursor or Claude Code.
              </p>
            </SlideText>
          </article>
        </div>
      </div>
    </section>
  );
}
