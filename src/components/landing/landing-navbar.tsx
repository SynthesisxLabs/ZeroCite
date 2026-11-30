"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ZeroCiteMark } from "@/components/ui/zerocite-mark";

export function LandingNavbar({ authenticated = false }: { authenticated?: boolean }) {
  const [onLight, setOnLight] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setOnLight(window.scrollY > window.innerHeight * 0.72);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header className={`ts-nav ${onLight ? "on-light" : ""}`}>
      <Link
        href="/"
        className={`flex w-fit items-center gap-2 text-[15px] font-semibold tracking-[-0.03em] transition ${
          onLight ? "text-[#1a0e08]" : "text-white"
        }`}
      >
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-md ${
            onLight
              ? "bg-[#1a0e08]"
              : "bg-[#140a05]/60 ring-1 ring-white/15"
          }`}
        >
          <ZeroCiteMark className="h-4 w-4" />
        </span>
        <span>
          Zero<span className="zerocite-gradient-text">Cite</span>
        </span>
      </Link>

      <nav aria-label="Primary Navigation" className="ts-nav-links hidden md:flex">
        <a href="#capabilities">How it works</a>
        <a href="#benchmarks">Benchmarks</a>
        <a href="#pricing">Pricing</a>
        <a href="#faq">FAQ</a>
      </nav>

      <div className="flex items-center justify-self-end gap-1.5">
        {!authenticated && (
          <Link
            href="/login"
            className={`hidden rounded-[10px] px-3 py-1.5 text-[13.5px] font-medium transition sm:inline-flex ${
              onLight
                ? "text-[#1a0e08]/80 hover:bg-[#1a0e08]/5 hover:text-[#ff7a2e] active:text-white"
                : "text-[#fff0e4]/85 hover:bg-white/10 hover:text-[#ff7a2e] active:text-white"
            }`}
          >
            Sign In
          </Link>
        )}
        <Link href={authenticated ? "/dashboard" : "/audit"} className="ts-nav-cta">
          <span>{authenticated ? "Dashboard" : "Workbench"}</span>
          <ArrowRight className="arrow h-3.5 w-3.5" aria-hidden="true" />
        </Link>

        <button
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
          className={`flex h-9 w-9 items-center justify-center rounded-[10px] md:hidden ${
            onLight
              ? "bg-[#1a0e08]/10 text-[#1a0e08]"
              : "bg-white/10 text-white"
          }`}
        >
          <span className="flex h-2.5 w-4 flex-col justify-between">
            <span
              className={`block h-[1.5px] w-full rounded bg-current transition-transform ${
                menuOpen ? "translate-y-[4px] rotate-45" : ""
              }`}
            />
            <span
              className={`block h-[1.5px] w-full rounded bg-current transition-transform ${
                menuOpen ? "-translate-y-[4px] -rotate-45" : ""
              }`}
            />
          </span>
        </button>
      </div>

      {menuOpen && (
        <div className="absolute top-[calc(100%+8px)] right-0 left-0 rounded-2xl bg-white p-1.5 shadow-[0_16px_40px_-12px_rgba(20,10,5,0.28)] ring-1 ring-[#1a0e08]/10 md:hidden">
          {[
            { label: "Capabilities", href: "#capabilities" },
            { label: "Benchmarks", href: "#benchmarks" },
            { label: "Pricing", href: "#pricing" },
            { label: "FAQ", href: "#faq" },
            ...(!authenticated ? [{ label: "Sign In", href: "/login" }] : []),
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="flex h-11 items-center justify-between rounded-[11px] px-3 text-sm font-medium text-[#1a0e08] hover:bg-[#f2ebe1]"
            >
              <span>{item.label}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#7a2306]" aria-hidden="true" />
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
