import Link from "next/link";
import { ArrowRight, GitCompareArrows } from "lucide-react";

export function LandingNavbar() {
  return (
    <header className="w-full py-5">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#fff6ef] transition hover:opacity-85"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-[#fff6ef] ring-1 ring-white/20 backdrop-blur-xs">
            <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight">
            ZeroCite
          </span>
        </Link>

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-7 text-sm font-medium text-[#fff0e4]/80 md:flex"
        >
          <a href="#capabilities" className="transition hover:text-white">
            Capabilities
          </a>
          <a href="#benchmarks" className="transition hover:text-white">
            Benchmarks
          </a>
          <a href="#audience" className="transition hover:text-white">
            Use Cases
          </a>
          <a href="#pricing" className="transition hover:text-white">
            Pricing
          </a>
          <a href="#faq" className="transition hover:text-white">
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/audit"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#fff6ef] px-4 py-2 text-xs font-semibold text-[#1a0e08] shadow-xs transition hover:bg-white active:translate-y-px"
          >
            <span>Open Workbench</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}
