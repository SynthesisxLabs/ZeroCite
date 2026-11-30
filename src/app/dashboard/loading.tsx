export default function DashboardLoading() {
  return (
    <div
      className="min-h-screen bg-[#0d0d0f] text-[#f4f4f5]"
      aria-busy="true"
      aria-label="Loading ZeroCite Dashboard"
    >
      <div className="h-12 border-b border-white/[0.08] bg-[#0d0d0f]" />
      <div className="mx-auto max-w-6xl space-y-4 p-6">
        <div className="h-8 w-64 rounded-lg bg-[#19191c]" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="h-24 rounded-xl bg-[#19191c]" />
          <div className="h-24 rounded-xl bg-[#19191c]" />
          <div className="h-24 rounded-xl bg-[#19191c]" />
        </div>
        <div className="h-64 rounded-xl bg-[#19191c]" />
      </div>
    </div>
  );
}
