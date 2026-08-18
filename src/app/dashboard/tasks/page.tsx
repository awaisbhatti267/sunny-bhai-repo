import { Suspense } from "react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { TasksBoard } from "./TasksBoard";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ assigneeId?: string; from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const { assigneeId, from, to } = params;

  return (
    <div className="space-y-4 h-full">
      {/* Instant shell */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Date Range:</span>
        <DateRangeFilter
          from={from}
          to={to}
          extraParams={assigneeId ? { assigneeId } : {}}
        />
      </div>

      <Suspense fallback={<PageContentSkeleton rows={8} showStats={false} />}>
        <TasksBoard assigneeId={assigneeId} from={from} to={to} />
      </Suspense>
    </div>
  );
}
