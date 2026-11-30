"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Copy } from "lucide-react";

interface CopyButtonProps {
  text: string;
  label: string;
  ariaLabel?: string;
  className?: string;
  variant?: "default" | "dark";
}

function legacyExecCopy(value: string): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement("textarea"), { value });
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } finally {
    field.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }
}

export function CopyButton({
  text,
  label,
  ariaLabel,
  className = "",
  variant = "default",
}: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [announcement, setAnnouncement] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toggleNbspRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    if (!text) return;
    if (timerRef.current) clearTimeout(timerRef.current);

    let succeeded = false;
    try {
      await navigator.clipboard.writeText(text);
      succeeded = true;
    } catch {
      succeeded = legacyExecCopy(text);
    }

    toggleNbspRef.current = !toggleNbspRef.current;
    const suffix = toggleNbspRef.current ? "\u00A0" : "";
    setStatus(succeeded ? "copied" : "failed");
    setAnnouncement((succeeded ? "Copied" : "Copy failed") + suffix);

    timerRef.current = setTimeout(() => {
      setStatus("idle");
      setAnnouncement("");
    }, 2200);
  }

  const baseStyles =
    variant === "dark"
      ? "border-slate-700 bg-slate-800/90 text-slate-100 hover:border-slate-500 hover:bg-slate-800"
      : "border-[#e4e4e7] bg-white text-[#18181b] hover:border-zinc-300 hover:bg-[#f4f4f5]";

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        disabled={!text}
        aria-label={ariaLabel}
        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition duration-150 active:translate-y-px disabled:opacity-50 ${baseStyles} ${className}`}
      >
        {status === "copied" ? (
          <Check className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
        ) : status === "failed" ? (
          <AlertCircle className="h-3.5 w-3.5 text-[#be123c]" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
        )}
        <span>
          {status === "copied"
            ? "Copied"
            : status === "failed"
              ? "Copy failed"
              : label}
        </span>
      </button>
      <span
        role="status"
        className={`text-xs font-medium transition-opacity duration-150 ${
          status === "copied"
            ? "text-[#047857] opacity-100"
            : status === "failed"
              ? "text-[#be123c] opacity-100"
              : "pointer-events-none sr-only opacity-0"
        }`}
      >
        {announcement}
      </span>
    </span>
  );
}
