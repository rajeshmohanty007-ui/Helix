export default function CalendarLoading() {
  return (
    <div className="h-full min-h-0 flex-1 flex flex-col animate-pulse">
      {/* Calendar Action Bar Skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-[var(--border-color)] bg-[var(--bg-card)]">
        <div className="space-y-1.5">
          <div className="h-4 w-32 rounded bg-[var(--bg-hover)]" />
          <div className="hidden sm:block h-3 w-56 rounded bg-[var(--bg-hover)]" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-36 rounded-xl bg-[var(--bg-hover)]" />
          <div className="h-8 w-32 rounded-xl bg-[var(--bg-hover)]" />
        </div>
      </div>

      <div className="flex-1 min-h-0 p-4">
        {/* Desktop view */}
        <div className="hidden h-full w-full lg:flex gap-4">
          {/* Left Column (Month Calendar) */}
          <div className="h-full w-[60%] flex flex-col gap-4 border border-[var(--border-color)] bg-[var(--bg-card)] rounded-2xl p-4">
            <div className="flex justify-between items-center pb-2">
              <div className="h-8 w-32 rounded bg-[var(--bg-hover)]" />
              <div className="flex gap-2">
                <div className="h-8 w-8 rounded bg-[var(--bg-hover)]" />
                <div className="h-8 w-8 rounded bg-[var(--bg-hover)]" />
              </div>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={`wk-${i}`} className="h-6 rounded bg-[var(--bg-hover)]" />
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2 flex-1">
              {Array.from({ length: 42 }).map((_, i) => (
                <div key={`day-${i}`} className="h-14 rounded-xl bg-[var(--bg-hover)]" />
              ))}
            </div>
          </div>

          {/* Right Column (Day View / Schedule) */}
          <div className="h-full flex-1 flex flex-col gap-4 border border-[var(--border-color)] bg-[var(--bg-card)] rounded-2xl p-4">
            <div className="flex justify-between items-center pb-2">
              <div className="h-8 w-44 rounded bg-[var(--bg-hover)]" />
              <div className="h-10 w-24 rounded-lg bg-[var(--bg-hover)]" />
            </div>
            <div className="flex-1 space-y-4 overflow-hidden">
              <div className="h-20 rounded-xl bg-[var(--bg-hover)]" />
              <div className="h-20 rounded-xl bg-[var(--bg-hover)]" />
              <div className="h-20 rounded-xl bg-[var(--bg-hover)]" />
            </div>
          </div>
        </div>

        {/* Mobile view */}
        <div className="flex h-full w-full flex-col gap-4 lg:hidden">
          <div className="rounded-2xl bg-[var(--bg-card)] p-4 border border-[var(--border-color)] space-y-3">
            <div className="flex justify-between items-center">
              <div className="h-7 w-28 rounded bg-[var(--bg-hover)]" />
              <div className="h-7 w-20 rounded bg-[var(--bg-hover)]" />
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 35 }).map((_, i) => (
                <div key={`mday-${i}`} className="h-10 rounded-xl bg-[var(--bg-hover)]" />
              ))}
            </div>
          </div>
          <div className="h-24 rounded-2xl bg-[var(--bg-card)] p-4 border border-[var(--border-color)]" />
        </div>
      </div>
    </div>
  );
}
