export function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-56 rounded-lg bg-surface-muted" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl bg-surface-muted border border-hairline" />
        ))}
      </div>
      <div className="h-72 rounded-xl bg-surface-muted border border-hairline" />
    </div>
  );
}

export function CardGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border border-hairline bg-surface overflow-hidden">
          <div className="aspect-[16/10] bg-surface-muted" />
          <div className="p-5 space-y-3">
            <div className="h-3 w-28 rounded bg-surface-muted" />
            <div className="h-5 w-4/5 rounded bg-surface-muted" />
            <div className="h-3 w-2/3 rounded bg-surface-muted" />
            <div className="h-3 w-1/2 rounded bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
