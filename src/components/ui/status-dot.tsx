"use client";

export type StatusTone = "ready" | "running" | "partial" | "error";

const TONE_CLASSES: Record<StatusTone, string> = {
  ready: "bg-[#047857]",
  running: "bg-[#b45309] animate-pulse",
  partial: "bg-[#b45309]",
  error: "bg-[#be123c]",
};

export function StatusDot({
  tone,
  label,
}: {
  tone: StatusTone;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#18181b]">
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${TONE_CLASSES[tone]}`}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}
