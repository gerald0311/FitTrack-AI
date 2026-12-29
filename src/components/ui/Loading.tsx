export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted" role="status">
      <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-transparent" aria-hidden />
      {label}
    </div>
  );
}

export function SkeletonCard({ h = 120 }: { h?: number }) {
  return <div className="animate-pulse rounded-3xl border border-line bg-surface" style={{ height: h }} />;
}
