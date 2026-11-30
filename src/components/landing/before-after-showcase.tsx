"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/* ─── timing constants (seconds from inView) ─────────────────────────── */
const T_QUERY_IN    = 1.3;   // Audit Query card fully faded in
const T_LINE_START  = 2.8;   // orange line begins (stem + split together)
const T_LINE_END    = 3.5;   // line animation done
const T_LABELS_IN   = 3.6;   // labels appear at line tips
const T_CARDS_IN    = 4.0;   // card boxes scale up
const T_TEXT_LEFT   = 4.6;   // left typewriter starts
const T_TEXT_RIGHT  = 5.2;   // right typewriter starts

const LEFT_LINES = [
  "Missing 35–80 word direct-answer lead in opening 180 words",
  "No Markdown comparison table (Cashfree & Reddit cited instead)",
  "Uncovered People Also Ask headings & missing FAQPage JSON-LD",
];
const RIGHT_LINES = [
  "Direct-answer lead + verified 2026 pricing matrix inserted",
  "PAA buyer questions mapped to H2/H3 + Schema.org JSON-LD",
  "1-click Cursor / Claude Code prompt + PDF & JSON export",
];

function useTypewriter(text: string, startAt: boolean, speed = 18) {
  const [displayed, setDisplayed] = useState("");
  useEffect(() => {
    if (!startAt) { setDisplayed(""); return; }
    setDisplayed("");
    let i = 0;
    const id = setInterval(() => {
      i++;
      setDisplayed(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, startAt, speed]);
  return displayed;
}

function useInView() {
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setInView(true); obs.disconnect(); } },
      { threshold: 0.15 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return { ref, inView };
}

function useAfter(start: boolean, seconds: number) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!start) return;
    const id = setTimeout(() => setReady(true), seconds * 1000);
    return () => clearTimeout(id);
  }, [start, seconds]);
  return ready;
}

function TypeLine({
  text,
  startAt,
  icon,
  delay = 0,
}: {
  text: string;
  startAt: boolean;
  icon: React.ReactNode;
  delay?: number;
}) {
  const [go, setGo] = useState(false);
  useEffect(() => {
    if (!startAt) return;
    const id = setTimeout(() => setGo(true), delay);
    return () => clearTimeout(id);
  }, [startAt, delay]);
  const typed = useTypewriter(text, go);
  return (
    <li className="flex items-start gap-2 min-h-[1.25rem]">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span>
        {typed}
        <span className={go && typed.length < text.length ? "animate-pulse" : "hidden"}>|</span>
      </span>
    </li>
  );
}

export function BeforeAfterShowcase() {
  const { ref: sectionRef, inView } = useInView();

  const queryVisible  = useAfter(inView, T_QUERY_IN);
  const lineGrowing   = useAfter(inView, T_LINE_START);
  const linesDone     = useAfter(inView, T_LINE_END);
  const labelsVisible = useAfter(inView, T_LABELS_IN);
  const cardsVisible  = useAfter(inView, T_CARDS_IN);
  const textLeft      = useAfter(inView, T_TEXT_LEFT);
  const textRight     = useAfter(inView, T_TEXT_RIGHT);

  return (
    <section
      ref={sectionRef as React.RefObject<HTMLElement>}
      className="paper-grain-surface w-full py-20"
    >
      <div className="paper-grain-overlay" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6">

        {/* ── 1. TITLE: "Eg" → "Example" ───────────────────────────── */}
        <div className="text-center overflow-hidden">
          <h2
            className="text-3xl font-semibold tracking-[-0.035em] text-[#1a0e08] sm:text-4xl"
            style={{
              opacity: inView ? 1 : 0,
              transition: "opacity 0.4s ease",
            }}
          >
            <span
              style={{
                display: "inline-block",
                maxWidth: inView ? "400px" : "2ch",
                overflow: "hidden",
                whiteSpace: "nowrap",
                /* 1.2 s expansion as requested */
                transition: inView
                  ? "max-width 1.2s cubic-bezier(0.22,1,0.36,1)"
                  : "none",
              }}
            >
              Example
            </span>
          </h2>
          <p
            className="mt-2 text-sm text-[#5c4a40]"
            style={{
              opacity: inView ? 1 : 0,
              transition: "opacity 0.6s 1s ease",
            }}
          >
            Real 4-surface diagnosis &amp; patch output
          </p>
        </div>

        {/* ── 2. AUDIT QUERY CARD — 1.3 s fade ────────────────────── */}
        <div
          className="mx-auto mt-8 max-w-2xl rounded-2xl border border-[#1a0e08]/10 bg-white p-5 shadow-[0_8px_30px_-16px_rgba(20,10,5,0.16)]"
          style={{
            opacity: queryVisible ? 1 : 0,
            transform: queryVisible ? "translateY(0)" : "translateY(16px)",
            /* 1.3 s fade as requested */
            transition: "opacity 1.3s ease, transform 0.9s cubic-bezier(0.22,1,0.36,1)",
          }}
        >
          <div className="text-[11px] font-medium text-[#71717a]">Audit Query</div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#1a0e08]">
            &ldquo;best payment gateway for Indian startups&rdquo; — Target:{" "}
            <code className="rounded bg-[#f2ebe1] px-1.5 py-0.5 font-mono text-xs">razorpay.com</code>{" "}
            vs Rival:{" "}
            <code className="rounded bg-[#f2ebe1] px-1.5 py-0.5 font-mono text-xs">cashfree.com</code>{" "}
            (India · <code className="font-mono text-xs">google.co.in</code>)
          </p>
        </div>

        {/* ── 3. ORANGE T-CONNECTOR + LABELS pinned to line tips ───── */}
        {/*
            Layout (all in one relative container):
            - stem: grows down from center of query card bottom
            - left arm + right arm: grow simultaneously from center outward
            - left drop + right drop: short vertical lines at each arm tip
            - Labels sit directly below each drop tip, left-aligned on left, right-aligned on right
        */}
        <div
          aria-hidden="false"
          className="mx-auto max-w-2xl overflow-visible"
          style={{ position: "relative", height: 72 }}
        >
          {/* vertical stem — 20 px tall */}
          <div style={{
            position: "absolute", left: "50%", top: 0,
            width: 2, borderRadius: 2,
            backgroundColor: "#ff5b14",
            height: lineGrowing ? 20 : 0,
            transform: "translateX(-50%)",
            /* stem + arms start together, stem just runs first 0.3 s */
            transition: lineGrowing
              ? "height 0.3s cubic-bezier(0.22,1,0.36,1)"
              : "none",
          }} />

          {/* left arm — grows from center to left */}
          <div style={{
            position: "absolute", right: "50%", top: 20,
            height: 2, borderRadius: 2,
            backgroundColor: "#ff5b14",
            /* arms grow simultaneously with stem (0.1 s delay so stem starts first) */
            width: lineGrowing ? "50%" : 0,
            transition: lineGrowing
              ? "width 0.5s 0.1s cubic-bezier(0.22,1,0.36,1)"
              : "none",
          }} />

          {/* right arm */}
          <div style={{
            position: "absolute", left: "50%", top: 20,
            height: 2, borderRadius: 2,
            backgroundColor: "#ff5b14",
            width: lineGrowing ? "50%" : 0,
            transition: lineGrowing
              ? "width 0.5s 0.1s cubic-bezier(0.22,1,0.36,1)"
              : "none",
          }} />

          {/* left vertical drop */}
          <div style={{
            position: "absolute", left: 0, top: 20,
            width: 2, borderRadius: 2,
            backgroundColor: "#ff5b14",
            height: linesDone ? 18 : 0,
            transition: linesDone
              ? "height 0.25s 0.1s cubic-bezier(0.22,1,0.36,1)"
              : "none",
          }} />

          {/* right vertical drop */}
          <div style={{
            position: "absolute", right: 0, top: 20,
            width: 2, borderRadius: 2,
            backgroundColor: "#ff5b14",
            height: linesDone ? 18 : 0,
            transition: linesDone
              ? "height 0.25s 0.1s cubic-bezier(0.22,1,0.36,1)"
              : "none",
          }} />

          {/* LEFT label — centered under left arm (midpoint = 25%) */}
          <div style={{
            position: "absolute", left: "0%", top: 42,
            transform: labelsVisible
              ? "translateX(-50%) translateY(0)"
              : "translateX(-50%) translateY(6px)",
            opacity: labelsVisible ? 1 : 0,
            transition: "opacity 0.35s ease, transform 0.35s ease",
          }}>
            <span className="inline-flex rounded-full border border-[#1a0e08]/10 bg-[#f2ebe1] px-3.5 py-1 text-xs font-medium text-[#5c4a40] whitespace-nowrap">
              Without&nbsp;<span className="zerocite-gradient-text font-semibold">ZeroCite</span>
            </span>
          </div>

          {/* RIGHT label — centered under right arm (midpoint = 75%) */}
          <div style={{
            position: "absolute", left: "100%", top: 42,
            transform: labelsVisible
              ? "translateX(-50%) translateY(0)"
              : "translateX(-50%) translateY(6px)",
            opacity: labelsVisible ? 1 : 0,
            transition: "opacity 0.35s 0.08s ease, transform 0.35s 0.08s ease",
          }}>
            <span className="inline-flex rounded-full bg-[#1a0e08] px-3.5 py-1 text-xs font-semibold text-[#fff6ef] whitespace-nowrap">
              With&nbsp;<span className="zerocite-gradient-text">ZeroCite</span>&nbsp;Patch
            </span>
          </div>
        </div>

        {/* ── 4. SIDE-BY-SIDE CARDS (no labels here — above connector) ── */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">

          {/* LEFT: Without ZeroCite */}
          <div
            className="w-full rounded-2xl border border-[#1a0e08]/10 bg-white p-5 shadow-[0_12px_32px_-16px_rgba(20,10,5,0.14)]"
            style={{
              opacity: cardsVisible ? 1 : 0,
              transform: cardsVisible ? "scaleY(1)" : "scaleY(0.65)",
              transformOrigin: "top center",
              transition: "opacity 0.45s ease, transform 0.5s cubic-bezier(0.22,1,0.36,1)",
            }}
          >
            <div className="flex items-center justify-between border-b border-[#1a0e08]/10 pb-3">
              <span className="font-mono text-xs font-semibold text-[#1a0e08]">
                razorpay.com (#1 Organic)
              </span>
              <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#be123c]">
                2/6 Signals · 0/3 AI
              </span>
            </div>
            <ul className="mt-4 space-y-2.5 text-xs text-[#5c4a40]">
              {LEFT_LINES.map((line, i) => (
                <TypeLine
                  key={i}
                  text={line}
                  startAt={textLeft}
                  delay={i * 650}
                  icon={<XCircle className="h-3.5 w-3.5 text-[#be123c]" />}
                />
              ))}
            </ul>
          </div>

          {/* RIGHT: With ZeroCite Patch */}
          <div
            className="w-full rounded-2xl border border-[#ff5b14]/35 bg-white p-5 shadow-[0_12px_32px_-16px_rgba(255,91,20,0.18)]"
            style={{
              opacity: cardsVisible ? 1 : 0,
              transform: cardsVisible ? "scaleY(1)" : "scaleY(0.65)",
              transformOrigin: "top center",
              transition: "opacity 0.45s 0.1s ease, transform 0.5s 0.1s cubic-bezier(0.22,1,0.36,1)",
            }}
          >
            <div className="flex items-center justify-between border-b border-[#1a0e08]/10 pb-3">
              <span className="font-mono text-xs font-semibold text-[#1a0e08]">
                razorpay.com (Patched)
              </span>
              <span className="rounded-full bg-[#ecfdf5] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#047857]">
                6/6 Signals · Ready
              </span>
            </div>
            <ul className="mt-4 space-y-2.5 text-xs text-[#1a0e08]">
              {RIGHT_LINES.map((line, i) => (
                <TypeLine
                  key={i}
                  text={line}
                  startAt={textRight}
                  delay={i * 650}
                  icon={<CheckCircle2 className="h-3.5 w-3.5 text-[#047857]" />}
                />
              ))}
            </ul>
            <div className="mt-4 border-t border-[#1a0e08]/10 pt-3 text-right">
              <Link
                href="/audit"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#c2410c] hover:underline"
                style={{
                  opacity: textRight ? 1 : 0,
                  transition: "opacity 0.4s 2s ease",
                }}
              >
                <span>Inspect live in Workbench</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
