"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, AlertCircle } from "lucide-react";

interface CopyButtonProps {
  text: string;
  label: string;
  ariaLabel?: string;
  className?: string;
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

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={ariaLabel}
        className={`inline-flex min-h-[36px] min-w-[36px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 shadow-xs transition hover:border-stone-400 hover:bg-stone-50 active:translate-y-px ${className}`}
      >
        {status === "copied" ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        ) : status === "failed" ? (
          <AlertCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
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
        className={`text-xs font-medium ${
          status === "copied"
            ? "text-emerald-700 opacity-100"
            : status === "failed"
              ? "text-rose-700 opacity-100"
              : "pointer-events-none opacity-0"
        }`}
      >
        {announcement}
      </span>
    </span>
  );
}
