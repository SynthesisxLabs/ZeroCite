import { useId } from "react";

export function ZeroCiteMark({ className = "h-5 w-5" }: { className?: string }) {
  const gradId = useId();

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="18"
          y1="14"
          x2="18"
          y2="56"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#c2410c" />
          <stop offset="55%" stopColor="#ff5b14" />
          <stop offset="100%" stopColor="#ffc9a3" />
        </linearGradient>
      </defs>

      {/* Three ascending signal bars */}
      <rect x="8" y="40" width="9" height="16" rx="3" fill={`url(#${gradId})`} />
      <rect x="20" y="28" width="9" height="28" rx="3" fill={`url(#${gradId})`} />
      <rect x="32" y="14" width="9" height="42" rx="3" fill={`url(#${gradId})`} />

      {/* Segmented AI citation ring */}
      <circle
        cx="50"
        cy="18"
        r="7.5"
        stroke="#ff5b14"
        strokeWidth="4"
        strokeDasharray="6 4"
        strokeLinecap="butt"
      />
    </svg>
  );
}
