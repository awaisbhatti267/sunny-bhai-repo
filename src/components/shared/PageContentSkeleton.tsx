export function PageContentSkeleton({
  rows = 6,
  showStats = true,
}: {
  rows?: number;
  showStats?: boolean;
}) {
  return (
    <div className="space-y-4 animate-pulse">
      {showStats && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-slate-100 border border-slate-200" />
          ))}
        </div>
      )}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-12 border-b border-slate-100 bg-slate-50/80"
            style={{ opacity: 1 - i * 0.08 }}
          />
        ))}
      </div>
    </div>
  );
}
