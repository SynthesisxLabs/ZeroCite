import Link from "next/link";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";

export function BeforeAfterShowcase() {
  return (
    <section className="paper-grain-surface w-full py-20">
      <div className="paper-grain-overlay" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6">
        <div className="text-center">
          <h2 className="text-3xl font-semibold tracking-[-0.035em] text-[#1a0e08] sm:text-4xl">
            Example
          </h2>
          <p className="mt-2 text-sm text-[#5c4a40]">
            Real 4-surface diagnosis &amp; patch output
          </p>
        </div>

        {/* Prompt / Audit Query Card */}
        <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-[#1a0e08]/10 bg-white p-5 shadow-[0_8px_30px_-16px_rgba(20,10,5,0.16)]">
          <div className="text-[11px] font-medium text-[#71717a]">
            Audit Query
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#1a0e08]">
            &ldquo;best payment gateway for Indian startups&rdquo; — Target:{" "}
            <code className="rounded bg-[#f2ebe1] px-1.5 py-0.5 font-mono text-xs">
              razorpay.com
            </code>{" "}
            vs Rival:{" "}
            <code className="rounded bg-[#f2ebe1] px-1.5 py-0.5 font-mono text-xs">
              cashfree.com
            </code>{" "}
            (India · <code className="font-mono text-xs">google.co.in</code>)
          </p>
        </div>

        {/* Branching Hairline Connectors (Desktop) */}
        <div
          aria-hidden="true"
          className="mx-auto hidden h-10 max-w-2xl grid-cols-2 md:grid"
        >
          <div className="border-r border-[#140a05]/15" />
          <div />
          <div className="col-span-2 mx-auto h-px w-full border-t border-[#140a05]/15" />
        </div>

        {/* Side-by-Side Before vs After Cards */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:mt-0 md:grid-cols-2">
          {/* Left: Without ZeroCite */}
          <div className="flex flex-col items-center">
            <span className="mb-3 inline-flex rounded-full border border-[#1a0e08]/10 bg-[#f2ebe1] px-3.5 py-1 text-xs font-medium text-[#5c4a40]">
              Without&nbsp;<span className="zerocite-gradient-text font-semibold">ZeroCite</span>
            </span>
            <div className="w-full rounded-2xl border border-[#1a0e08]/10 bg-white p-5 shadow-[0_12px_32px_-16px_rgba(20,10,5,0.14)]">
              <div className="flex items-center justify-between border-b border-[#1a0e08]/10 pb-3">
                <span className="font-mono text-xs font-semibold text-[#1a0e08]">
                  razorpay.com (#1 Organic)
                </span>
                <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#be123c]">
                  2/6 Signals · 0/3 AI
                </span>
              </div>
              <ul className="mt-4 space-y-2.5 text-xs text-[#5c4a40]">
                <li className="flex items-center gap-2">
                  <XCircle className="h-3.5 w-3.5 shrink-0 text-[#be123c]" />
                  <span>Missing 35–80 word direct-answer lead in opening 180 words</span>
                </li>
                <li className="flex items-center gap-2">
                  <XCircle className="h-3.5 w-3.5 shrink-0 text-[#be123c]" />
                  <span>No Markdown comparison table (Cashfree &amp; Reddit cited instead)</span>
                </li>
                <li className="flex items-center gap-2">
                  <XCircle className="h-3.5 w-3.5 shrink-0 text-[#be123c]" />
                  <span>Uncovered People Also Ask headings &amp; missing FAQPage JSON-LD</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right: With ZeroCite */}
          <div className="flex flex-col items-center">
            <span className="mb-3 inline-flex rounded-full bg-[#1a0e08] px-3.5 py-1 text-xs font-semibold text-[#fff6ef]">
              With&nbsp;<span className="zerocite-gradient-text">ZeroCite</span>&nbsp;Patch
            </span>
            <div className="w-full rounded-2xl border border-[#ff5b14]/35 bg-white p-5 shadow-[0_12px_32px_-16px_rgba(255,91,20,0.18)]">
              <div className="flex items-center justify-between border-b border-[#1a0e08]/10 pb-3">
                <span className="font-mono text-xs font-semibold text-[#1a0e08]">
                  razorpay.com (Patched)
                </span>
                <span className="rounded-full bg-[#ecfdf5] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#047857]">
                  6/6 Signals · Ready
                </span>
              </div>
              <ul className="mt-4 space-y-2.5 text-xs text-[#1a0e08]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#047857]" />
                  <span>Direct-answer lead + verified 2026 pricing matrix inserted</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#047857]" />
                  <span>PAA buyer questions mapped to H2/H3 + Schema.org JSON-LD</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#047857]" />
                  <span>1-click Cursor / Claude Code prompt + PDF &amp; JSON export</span>
                </li>
              </ul>
              <div className="mt-4 border-t border-[#1a0e08]/10 pt-3 text-right">
                <Link
                  href="/audit"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#c2410c] hover:underline"
                >
                  <span>Inspect live in Workbench</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
