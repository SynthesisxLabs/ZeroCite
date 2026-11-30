export default function Loading() {
  return (
    <div
      className="min-h-screen bg-[#fafafa]"
      aria-busy="true"
      aria-label="Loading ZeroCite"
    >
      <div className="border-b border-[#e4e4e7] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="line-shimmer h-5 w-36 rounded-full" />
          <div className="line-shimmer h-6 w-44 rounded-full" />
        </div>
      </div>

      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6">
        <div className="rounded-xl border border-[#e4e4e7] bg-white p-5 space-y-3">
          <div className="line-shimmer h-3.5 w-48 rounded-full" />
          <div className="line-shimmer h-3 w-[85%] rounded-full" />
          <div className="line-shimmer h-3 w-[68%] rounded-full" />
        </div>

        <div className="rounded-xl border border-[#e4e4e7] bg-white p-5 space-y-3">
          <div className="line-shimmer h-3 w-[92%] rounded-full" />
          <div className="line-shimmer h-3 w-[78%] rounded-full" />
          <div className="line-shimmer h-3 w-[64%] rounded-full" />
          <div className="line-shimmer h-3 w-[52%] rounded-full" />
        </div>
      </div>
    </div>
  );
}
