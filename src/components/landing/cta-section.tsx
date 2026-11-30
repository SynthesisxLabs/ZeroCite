import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CtaSection() {
  return (
    <section className="paper-grain-surface border-t border-[#e4e4e7] py-20">
      <div className="paper-grain-overlay" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6">
        <h2 className="text-3xl font-semibold tracking-tight text-[#1a0e08] sm:text-4xl">
          See where AI search skips your #1 pages
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#525252] sm:text-base">
          Run an offline demo preset in milliseconds or connect your Scrapingdog
          key to audit live SERPs, AI Mode, and ChatGPT.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/audit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1a0e08] px-6 py-2.5 text-sm font-semibold text-[#f8f4ee] transition hover:bg-[#2a1309] active:translate-y-px"
          >
            <span>Open ZeroCite Workbench</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
