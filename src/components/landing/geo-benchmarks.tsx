"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const CARD_W = 210;
const CARD_H = 290;
const RESISTANCE = 0.22; // how much cards resist being pulled outside (0 = no movement, 1 = free)

const SURFACES = [
  {
    index: "01",
    tag: "SERP Baseline",
    badge: "G",
    badgeBg: "#4285F4",
    name: "Google Organic",
    description:
      "Finds your target URL rank and establishes the top-10 organic baseline.",
    highlight: false, // white
  },
  {
    index: "02",
    tag: "LLM Search",
    badge: "GP",
    badgeBg: "#1a1a1a",
    name: "ChatGPT",
    description:
      "Checks live web-search citations to see which competitors get attributed.",
    highlight: true, // orange
  },
  {
    index: "03",
    tag: "Inline Summary",
    badge: "AI",
    badgeBg: "#34A853",
    name: "Google AI Overview",
    description:
      "Extracts cited domains from inline AI summaries and flags target omissions.",
    highlight: false, // white
  },
  {
    index: "04",
    tag: "Conversational",
    badge: "✦",
    badgeBg: "#8B5CF6",
    name: "Google AI Mode",
    description:
      "Captures conversational source cards, cited passages, and rival products.",
    highlight: true, // orange
  },
];

type Vec2 = { x: number; y: number };

/** Apply elastic resistance once a value leaves [min, max] */
function resist(val: number, min: number, max: number): number {
  if (val < min) return min + (val - min) * RESISTANCE;
  if (val > max) return max + (val - max) * RESISTANCE;
  return val;
}

export function GeoBenchmarks() {
  const containerRef = useRef<HTMLDivElement>(null);
  const originsRef = useRef<Vec2[]>([]);
  const topZRef = useRef(SURFACES.length);

  const [positions, setPositions] = useState<Vec2[]>(
    SURFACES.map(() => ({ x: 0, y: 0 })),
  );
  const [zIndexes, setZIndexes] = useState<number[]>(
    SURFACES.map((_, i) => i + 1),
  );
  /**
   * snapping[i] === true  → card i is currently animating back to origin.
   * We add a CSS transition only when snapping, so normal dragging stays instant.
   */
  const [snapping, setSnapping] = useState<boolean[]>(SURFACES.map(() => false));

  /** Set up initial evenly-spread positions */
  const initPositions = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const col = SURFACES.length;
    const gap = width / (col + 1);
    const midY = height / 2 - CARD_H / 2;
    const vertOffsets = [-8, 8, -8, 8];
    const pts = SURFACES.map((_, i) => ({
      x: gap * (i + 1) - CARD_W / 2,
      y: midY + vertOffsets[i],
    }));
    originsRef.current = pts.map((p) => ({ ...p }));
    setPositions(pts.map((p) => ({ ...p })));
    setSnapping(SURFACES.map(() => false));
  }, []);

  useEffect(() => {
    initPositions();
    const obs = new ResizeObserver(initPositions);
    if (containerRef.current) obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, [initPositions]);

  /** Ref that tracks the active drag (avoids stale closures) */
  const drag = useRef<{
    idx: number;
    startMX: number;
    startMY: number;
    startCX: number;
    startCY: number;
  } | null>(null);

  const onMouseDown = useCallback(
    (idx: number) => (e: React.MouseEvent) => {
      e.preventDefault();
      // Cancel any ongoing snap-back for this card
      setSnapping((prev) => {
        const next = [...prev];
        next[idx] = false;
        return next;
      });
      drag.current = {
        idx,
        startMX: e.clientX,
        startMY: e.clientY,
        startCX: positions[idx].x,
        startCY: positions[idx].y,
      };
      // Raise z-index
      topZRef.current += 1;
      const z = topZRef.current;
      setZIndexes((prev) => {
        const next = [...prev];
        next[idx] = z;
        return next;
      });
    },
    [positions],
  );

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!drag.current || !containerRef.current) return;
      const { idx, startMX, startMY, startCX, startCY } = drag.current;
      const { width, height } = containerRef.current.getBoundingClientRect();

      const rawX = startCX + (e.clientX - startMX);
      const rawY = startCY + (e.clientY - startMY);

      // Apply resistance once outside
      const newX = resist(rawX, 0, width - CARD_W);
      const newY = resist(rawY, 0, height - CARD_H);

      setPositions((prev) => {
        const next = [...prev];
        next[idx] = { x: newX, y: newY };
        return next;
      });
    };

    const onUp = () => {
      if (!drag.current || !containerRef.current) return;
      const { idx } = drag.current;
      const { width, height } = containerRef.current.getBoundingClientRect();
      const cur = positions[idx];
      const isOutside =
        cur.x < 0 ||
        cur.y < 0 ||
        cur.x > width - CARD_W ||
        cur.y > height - CARD_H;

      if (isOutside) {
        // Snap back to origin with spring animation
        setSnapping((prev) => {
          const next = [...prev];
          next[idx] = true;
          return next;
        });
        setPositions((prev) => {
          const next = [...prev];
          next[idx] = { ...originsRef.current[idx] };
          return next;
        });
        // Clear snap flag after transition ends (~500 ms)
        setTimeout(() => {
          setSnapping((prev) => {
            const next = [...prev];
            next[idx] = false;
            return next;
          });
        }, 520);
      }

      drag.current = null;
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [positions]);

  return (
    <section
      id="benchmarks"
      className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6"
    >
      <div className="text-center">
        <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#7a2306]">
          4 Discovery Surfaces
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-[#1a0e08] sm:text-4xl">
          Every audit checks four surfaces in one run
        </h2>
      </div>

      {/* Dark browser-chrome frame — overflow visible so cards can peek out */}
      <div className="relative mt-10 rounded-[20px] bg-[#111111] shadow-[0_32px_80px_rgba(0,0,0,0.45)]">
        {/* Browser chrome top bar */}
        <div className="flex items-center gap-2 rounded-t-[20px] border-b border-white/[0.07] px-5 py-3.5">
          <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
          <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
          <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          <div className="mx-auto rounded-md bg-white/[0.07] px-10 py-1 text-[11px] text-white/30">
            zerocite.com / audit
          </div>
        </div>

        {/* Canvas — overflow visible so cards can be dragged outside the dark box */}
        <div
          ref={containerRef}
          className="relative"
          style={{ height: 390, overflow: "visible" }}
        >
          {SURFACES.map((surface, i) => {
            const isSnapping = snapping[i];
            return (
              <div
                key={surface.name}
                onMouseDown={onMouseDown(i)}
                className="absolute select-none"
                style={{
                  width: CARD_W,
                  height: CARD_H,
                  left: positions[i].x,
                  top: positions[i].y,
                  zIndex: zIndexes[i],
                  cursor: drag.current?.idx === i ? "grabbing" : "grab",
                  transition: isSnapping
                    ? "left 0.5s cubic-bezier(0.34, 1.4, 0.64, 1), top 0.5s cubic-bezier(0.34, 1.4, 0.64, 1)"
                    : "none",
                }}
              >
                <div
                  className={`flex h-full w-full flex-col rounded-[18px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] ${
                    surface.highlight
                      ? "bg-[#ff5b14] text-white"
                      : "bg-white text-[#1a0e08]"
                  }`}
                >
                  {/* Badge + tag */}
                  <div className="flex items-start justify-between">
                    <span
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-[13px] font-bold text-white shadow-sm"
                      style={{ backgroundColor: surface.badgeBg }}
                    >
                      {surface.badge}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${
                        surface.highlight
                          ? "bg-white/20 text-white"
                          : "bg-[#f8f4ee] text-[#7a2306]"
                      }`}
                    >
                      {surface.tag}
                    </span>
                  </div>

                  {/* Name */}
                  <h3
                    className={`mt-4 text-[16px] font-semibold leading-tight tracking-[-0.02em] ${
                      surface.highlight ? "text-white" : "text-[#1a0e08]"
                    }`}
                  >
                    {surface.name}
                  </h3>

                  {/* Dotted divider */}
                  <div
                    className={`mt-4 border-t border-dashed ${
                      surface.highlight
                        ? "border-white/30"
                        : "border-[#1a0e08]/15"
                    }`}
                  />

                  {/* Description */}
                  <p
                    className={`mt-3 text-[12px] leading-relaxed ${
                      surface.highlight ? "text-white/85" : "text-[#57443a]"
                    }`}
                  >
                    {surface.description}
                  </p>

                  {/* Index */}
                  <div className="mt-auto">
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        surface.highlight
                          ? "text-white/50"
                          : "text-[#1a0e08]/30"
                      }`}
                    >
                      {surface.index}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-center font-mono text-[11px] text-[#7a2306]/50">
        drag to explore · release outside to snap back
      </p>
    </section>
  );
}
