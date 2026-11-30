"use client";

import Link from "next/link";
import { Check, Copy } from "lucide-react";
import { useState } from "react";

const INSTALL_CMD = "npx tsx scripts/seed-demo.ts && npm run dev";

export function LandingFooter() {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(INSTALL_CMD);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <footer className="relative overflow-hidden bg-[#140a05] pt-20 text-[#fff0e4]">
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        {/* Top Row: Install CTA + 2 Link Columns */}
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_max-content_max-content] lg:gap-20">
          <div>
            <h2 className="text-3xl font-semibold tracking-[-0.045em] text-[#fff6ef] sm:text-5xl">
              Run ZeroCite
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#b9a69a]">
              Seed the offline demo snapshots or launch the local GEO workbench
              in seconds.
            </p>

            <div className="mt-6 inline-flex max-w-full items-center gap-2 rounded-xl bg-[#fff3e9] p-1.5 pl-4 text-[#1a0e08]">
              <code className="truncate font-mono text-xs sm:text-[13px]">
                $ {INSTALL_CMD}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy ZeroCite run command"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1a0e08]/10 text-[#1a0e08] transition hover:bg-[#1a0e08]/15"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#fff6ef]">Product</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#b9a69a]">
              <li>
                <Link href="/audit" className="hover:text-[#fff6ef] hover:underline">
                  GEO Workbench
                </Link>
              </li>
              <li>
                <a href="#capabilities" className="hover:text-[#fff6ef] hover:underline">
                  Capabilities
                </a>
              </li>
              <li>
                <a href="#benchmarks" className="hover:text-[#fff6ef] hover:underline">
                  Benchmarks
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-[#fff6ef] hover:underline">
                  Pricing
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#fff6ef]">Project</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#b9a69a]">
              <li>
                <a
                  href="https://github.com/SynthesisxLabs/CiteDiff"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#fff6ef] hover:underline"
                >
                  GitHub
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-[#fff6ef] hover:underline">
                  Common Questions
                </a>
              </li>
              <li>
                <Link href="/audit" className="hover:text-[#fff6ef] hover:underline">
                  Live API Telemetry
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Hairline Divider & Credits */}
        <div className="mt-16 flex flex-col justify-between gap-3 border-t border-[#fff0e4]/15 pt-5 text-xs text-[#b9a69a] sm:flex-row sm:items-center">
          <div>
            Built by <span className="text-[#fff0e4]">Team L0QIX</span> ·
            Open-Source GEO Citation Debugger
          </div>
          <div className="flex items-center gap-5">
            <span>© 2026 ZeroCite</span>
            <span>MIT license</span>
          </div>
        </div>
      </div>

      {/* Giant Cropped Sunrise Wordmark (tasteskill.dev signature footer) */}
      <div className="relative mt-10 flex justify-center overflow-hidden pt-6 select-none">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-48"
          style={{
            background:
              "radial-gradient(65% 110% at 50% 100%, #ff5b14 0%, #7a230699 48%, transparent 80%)",
          }}
        />
        <div
          aria-hidden="true"
          className="relative z-10 translate-y-[18%] text-center font-semibold tracking-[-0.055em] text-[#fff0e4]"
          style={{ fontSize: "clamp(72px, 18vw, 240px)", lineHeight: 0.82 }}
        >
          ZeroCite
        </div>
      </div>
    </footer>
  );
}
