import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CtaSection() {
  return (
    <section className="tasteskill-hero-top py-24">
      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6">
        <h2 className="text-3xl font-semibold tracking-[-0.035em] text-[#fff6ef] sm:text-5xl">
          See where AI search skips your #1 pages
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#fff0e4]/90 sm:text-base">
          Run an offline demo preset in milliseconds or connect your Scrapingdog
          key to audit live SERPs, AI Mode, and ChatGPT.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/audit" className="ts-btn ts-btn-light h-12 px-6">
            <span>Open ZeroCite Workbench</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
