"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const CARD_WIDTH = 210;
const CARD_HEIGHT = 290;

const SURFACES = [
  {
    index: "01",
    tag: "SERP Baseline",
    badge: "G",
    badgeBg: "#4285F4",
    name: "Google Organic",
    description:
      "Finds your target URL rank and establishes the top-10 organic baseline.",
    highlight: false,
  },
  {
    index: "02",
    tag: "Inline Summary",
    badge: "AI",
    badgeBg: "#34A853",
    name: "Google AI Overview",
    description:
      "Extracts cited domains from inline AI summaries and flags target omissions.",
    highlight: false,
  },
  {
    index: "03",
    tag: "Conversational",
    badge: "✦",
    badgeBg: "#8B5CF6",
    name: "Google AI Mode",
    description:
      "Captures conversational source cards, cited passages, and rival products.",
    highlight: false,
  },
  {
    index: "04",
    tag: "LLM Search",
    badge: "GP",
    badgeBg: "#1a1a1a",
    name: "ChatGPT",
    description:
      "Checks live web-search citations to see which competitors get attributed.",
    highlight: true,
  },
];

type CardPos = { x: number; y: number };

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function GeoBenchmarks() {
  const containerRef = useRef<HTMLDivElement>(null);

  // We compute initial positions after mount so we know container size.
  const [positions, setPositions] = useState<CardPos[]>([
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ]);
  const [zIndexes, setZIndexes] = useState<number[]>([1, 2, 3, 4]);
  const originRef = useRef<CardPos[]>([
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ]);
  const topZRef = useRef(4);

  const initPositions = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();

    // Spread 4 cards evenly across the container with a slight vertical variation
    const cols = 4;
    const gap = width / (cols + 1);
    const midY = height / 2 - CARD_HEIGHT / 2;
    const vertOffsets = [10, -10, 10, -10];

    const initial = SURFACES.map((_, i) => ({
      x: gap * (i + 1) - CARD_WIDTH / 2,
      y: midY + vertOffsets[i],
    }));
    setPositions(initial);
    originRef.current = initial.map((p) => ({ ...p }));
  }, []);

  useEffect(() => {
    initPositions();
    const observer = new ResizeObserver(initPositions);
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [initPositions]);

  const dragging = useRef<{
    index: number;
    startMouseX: number;
    startMouseY: number;
    startCardX: number;
    startCardY: number;
  } | null>(null);

  const onMouseDown = useCallback(
    (index: number) => (e: React.MouseEvent) => {
      e.preventDefault();
      dragging.current = {
        index,
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        startCardX: positions[index].x,
        startCardY: positions[index].y,
      };
      // Bring to top
      topZRef.current += 1;
      setZIndexes((prev) => {
        const next = [...prev];
        next[index] = topZRef.current;
        return next;
      });
    },
    [positions],
  );

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging.current || !containerRef.current) return;
      const { index, startMouseX, startMouseY, startCardX, startCardY } =
        dragging.current;

      const { width, height } = containerRef.current.getBoundingClientRect();
      const maxX = width - CARD_WIDTH;
      const maxY = height - CARD_HEIGHT;

      const newX = clamp(
        startCardX + (e.clientX - startMouseX),
        0,
        maxX,
      );
      const newY = clamp(
        startCardY + (e.clientY - startMouseY),
        0,
        maxY,
      );

      setPositions((prev) => {
        const next = [...prev];
        next[index] = { x: newX, y: newY };
        return next;
      });
    };

    const onMouseUp = () => {
      if (!dragging.current || !containerRef.current) return;
      const { index, startCardX, startCardY } = dragging.current;
      const { width, height } = containerRef.current.getBoundingClientRect();
      const maxX = width - CARD_WIDTH;
      const maxY = height - CARD_HEIGHT;

      const cur = positions[index];
      // If the card is already clamped within bounds it stays; this is a final bounds check
      const finalX = clamp(cur.x, 0, maxX);
      const finalY = clamp(cur.y, 0, maxY);

      // Snap back if somehow outside (redundant safety net)
      if (finalX !== cur.x || finalY !== cur.y) {
        setPositions((prev) => {
          const next = [...prev];
          next[index] = { x: startCardX, y: startCardY };
          return next;
        });
      }

      dragging.current = null;
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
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

      {/* Dark browser-chrome frame */}
      <div className="mt-10 overflow-hidden rounded-[20px] bg-[#111111] shadow-[0_32px_80px_rgba(0,0,0,0.45)]">
        {/* Browser chrome top bar */}
        <div className="flex items-center gap-2 border-b border-white/[0.07] px-5 py-3.5">
          <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
          <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
          <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          <div className="mx-auto rounded-md bg-white/[0.07] px-10 py-1 text-[11px] text-white/30">
            zerocite.com / audit
          </div>
        </div>

        {/* Draggable canvas */}
        <div
          ref={containerRef}
          className="relative select-none"
          style={{ height: 380 }}
        >
          {SURFACES.map((surface, i) => (
            <div
              key={surface.name}
              onMouseDown={onMouseDown(i)}
              className="absolute cursor-grab active:cursor-grabbing"
              style={{
                width: CARD_WIDTH,
                height: CARD_HEIGHT,
                left: positions[i].x,
                top: positions[i].y,
                zIndex: zIndexes[i],
                transition: dragging.current?.index === i ? "none" : undefined,
              }}
            >
              <div
                className={`flex h-full w-full flex-col rounded-[18px] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] ${
                  surface.highlight
                    ? "bg-[#ff5b14] text-white"
                    : "bg-white text-[#1a0e08]"
                }`}
              >
                {/* Badge + tag row */}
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

                {/* Index number */}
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
          ))}
        </div>
      </div>

      {/* Hint text */}
      <p className="mt-3 text-center font-mono text-[11px] text-[#7a2306]/60">
        drag cards to explore · they snap back if released outside
      </p>
    </section>
  );
}
