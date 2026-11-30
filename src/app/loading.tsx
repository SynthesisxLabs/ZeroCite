export default function Loading() {
  return (
    <div className="min-h-screen bg-[#fafafa]" aria-busy="true" aria-label="Loading CiteDiff">
      <div className="border-b border-[#e4e4e7] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="h-6 w-36 animate-pulse rounded bg-[#f4f4f5]" />
          <div className="h-7 w-44 animate-pulse rounded-full bg-[#f4f4f5]" />
        </div>
      </div>

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        <div className="h-28 animate-pulse rounded-xl border border-[#e4e4e7] bg-white" />
        <div className="h-12 animate-pulse rounded-xl border border-[#e4e4e7] bg-white" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="h-20 animate-pulse rounded-xl border border-[#e4e4e7] bg-white" />
          <div className="h-20 animate-pulse rounded-xl border border-[#e4e4e7] bg-white" />
          <div className="h-20 animate-pulse rounded-xl border border-[#e4e4e7] bg-white" />
          <div className="h-20 animate-pulse rounded-xl border border-[#e4e4e7] bg-white" />
        </div>
        <div className="h-64 animate-pulse rounded-xl border border-[#e4e4e7] bg-white" />
      </div>
    </div>
  );
}
