import { Suspense } from "react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { TasksBoard } from "./TasksBoard";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{
    assigneeId?: string;
    from?: string;
    to?: string;
    view?: string;
    role?: string;
    departmentId?: string;
    position?: string;
  }>;
}) {
  const params = await searchParams;
  const { assigneeId, from, to, view, role, departmentId, position } = params;

  const extraParams: Record<string, string> = {};
  if (assigneeId) extraParams.assigneeId = assigneeId;
  if (view) extraParams.view = view;
  if (role) extraParams.role = role;
  if (departmentId) extraParams.departmentId = departmentId;
  if (position) extraParams.position = position;

  return (
    <div className="h-full space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <span className="text-xs font-medium text-slate-500">Date Range:</span>
        <DateRangeFilter from={from} to={to} extraParams={extraParams} />
      </div>

      <Suspense fallback={<PageContentSkeleton rows={8} showStats={false} />}>
        <TasksBoard
          assigneeId={assigneeId}
          from={from}
          to={to}
          view={view}
          role={role}
          departmentId={departmentId}
          position={position}
        />
      </Suspense>
    </div>
  );
}
