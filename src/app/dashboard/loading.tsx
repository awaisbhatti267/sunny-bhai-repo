export default function DashboardLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-7 w-48 bg-slate-200 rounded-lg" />
      <div className="h-4 w-72 bg-slate-100 rounded" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl" />
        ))}
      </div>
      <div className="h-64 bg-white border border-slate-200 rounded-xl mt-4" />
    </div>
  );
}
