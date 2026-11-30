import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function LandingFooter() {
  return (
    <footer className="ts-site-footer bg-[#140a05] pt-20 text-[#fff0e4]">
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        {/* Top Row: Workbench CTA + 2 Link Columns */}
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_max-content_max-content] lg:gap-20">
          <div>
            <h2 className="text-3xl font-semibold tracking-[-0.045em] text-[#fff6ef] sm:text-5xl">
              Debug your citations
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#b9a69a]">
              Compare your page against cited rivals across Google Organic, AI
              Overview, AI Mode, and ChatGPT—and export a ready-to-paste fix.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Link
                href="/audit"
                className="ts-btn ts-btn-light h-12 px-[23px] text-[15.5px]"
              >
                <span>Open GEO Workbench</span>
                <ArrowRight className="arrow h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                href="/login"
                className="ts-btn h-12 bg-white/10 px-[23px] text-[15.5px] text-[#fff6ef] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)] backdrop-blur-md hover:bg-white/20"
              >
                <span>Sign in to Cloud</span>
              </Link>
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
            <span>
              © 2026 <span className="zerocite-gradient-text font-medium">ZeroCite</span>
            </span>
            <span>MIT license</span>
          </div>
        </div>
      </div>

      {/* Giant Cropped Sunrise Wordmark (exact tasteskill.dev .foot-sunrise / .fs-glow) */}
      <div className="ts-foot-sunrise mt-20 select-none sm:mt-28" aria-hidden="true">
        <div className="ts-fs-glow" />
        <div className="ts-fs-fit">
          <div className="ts-fs-word">ZeroCite</div>
        </div>
      </div>
    </footer>
  );
}
