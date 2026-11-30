export function PixelDivider() {
  return (
    <div
      aria-hidden="true"
      className="relative z-10 w-full overflow-hidden select-none"
    >
      <div className="grid grid-cols-12 gap-0">
        {[
          "bg-transparent",
          "bg-white/40",
          "bg-transparent",
          "bg-white/70",
          "bg-white/30",
          "bg-white/80",
          "bg-white/50",
          "bg-transparent",
          "bg-white/70",
          "bg-white/40",
          "bg-white/80",
          "bg-transparent",
        ].map((cls, i) => (
          <div key={i} className={`h-6 ${cls}`} />
        ))}
      </div>
      <div className="grid grid-cols-12 gap-0">
        {[
          "bg-white/60",
          "bg-white",
          "bg-white/80",
          "bg-white",
          "bg-white/70",
          "bg-white",
          "bg-white",
          "bg-white/80",
          "bg-white",
          "bg-white/90",
          "bg-white",
          "bg-white/70",
        ].map((cls, i) => (
          <div key={i} className={`h-8 ${cls}`} />
        ))}
      </div>
      <div className="h-4 w-full bg-white" />
    </div>
  );
}
