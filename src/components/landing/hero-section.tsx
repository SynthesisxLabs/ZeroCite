"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, GitCompareArrows, Play } from "lucide-react";

export function HeroSection() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 40);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="relative z-10 mx-auto flex max-w-5xl flex-1 flex-col items-center justify-center px-6 pt-32 pb-24 text-center sm:pt-40 sm:pb-32">
      {/* tasteskill.dev style frosted glass pill */}
      <Link
        href="/audit"
        className={`hero-blur-enter mb-7 inline-flex min-h-[34px] items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-[13.5px] text-[#fff0e4]/85 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)] backdrop-blur-md transition duration-700 hover:bg-white/15 ${
          mounted
            ? "translate-y-0 scale-100 opacity-100 blur-0"
            : "translate-y-2 scale-95 opacity-0 blur-[8px]"
        }`}
        style={{ transitionDelay: "80ms" }}
      >
        <GitCompareArrows
          className="h-3.5 w-3.5 text-[#ffc9a3]"
          aria-hidden="true"
        />
        <span>
          <b className="font-semibold text-white">ZeroCite</b> · Open-Source GEO
          Citation Debugger
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-white/80" aria-hidden="true" />
      </Link>

      {/* Headline with staggered blur-resolve */}
      <h1 className="max-w-4xl text-4xl font-semibold tracking-[-0.042em] text-[#fff6ef] sm:text-6xl lg:text-[80px] lg:leading-[1.02]">
        <span
          className={`hero-blur-enter inline-block duration-900 ${
            mounted
              ? "translate-y-0 opacity-100 blur-0"
              : "translate-y-3 opacity-0 blur-[10px]"
          }`}
          style={{ transitionDelay: "120ms" }}
        >
          Rank #1 on Google.
        </span>{" "}
        <span
          className={`hero-blur-enter inline-block text-[#ffc9a3] duration-900 ${
            mounted
              ? "translate-y-0 opacity-100 blur-0"
              : "translate-y-3 opacity-0 blur-[10px]"
          }`}
          style={{ transitionDelay: "240ms" }}
        >
          Get Cited by AI.
        </span>
      </h1>

      {/* Subtitle */}
      <p
        className={`hero-blur-enter mt-6 max-w-[36rem] text-base leading-[1.55] tracking-[-0.01em] text-[#fff0e4]/90 duration-900 sm:text-[18.5px] ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
        style={{ transitionDelay: "360ms" }}
      >
        Diagnose why top-ranking pages receive zero citations inside Google AI
        Overviews, Google AI Mode, and ChatGPT—and ship the exact Markdown,
        JSON-LD, and coding-agent patch to close the gap.
      </p>

      {/* tasteskill.dev .btn action row */}
      <div
        className={`hero-blur-enter mt-9 flex flex-wrap items-center justify-center gap-2.5 duration-900 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
        style={{ transitionDelay: "460ms" }}
      >
        <Link href="/audit" className="ts-btn ts-btn-light h-12 px-6 text-[15.5px]">
          <Play className="h-4 w-4 text-[#ff5b14]" aria-hidden="true" />
          <span>Launch GEO Audit</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>

        <a
          href="#capabilities"
          className="ts-btn h-12 bg-white/10 px-6 text-[15.5px] text-[#fff6ef] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)] backdrop-blur-md hover:bg-white/20"
        >
          See How It Works
        </a>
      </div>

      {/* Micro-Proof Strip */}
      <div
        className={`hero-blur-enter mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-xs text-[#fff0e4]/80 duration-900 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
        style={{ transitionDelay: "560ms" }}
      >
        <span>4 Discovery Surfaces</span>
        <span aria-hidden="true">·</span>
        <span>6 Deterministic Signals</span>
        <span aria-hidden="true">·</span>
        <span>Cursor &amp; Claude Code Ready</span>
      </div>
    </div>
  );
}
