import { db } from "@/lib/db";
import dynamic from "next/dynamic";
import { AssigneeFilter } from "@/components/tasks/AssigneeFilter";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { getTenant, employeeTenantWhere } from "@/lib/tenant";
import Link from "next/link";
import { Plus } from "lucide-react";

const KanbanBoard = dynamic(
  () => import("@/components/tasks/KanbanBoard").then((m) => m.KanbanBoard),
  {
    loading: () => (
      <div className="h-96 bg-slate-100 rounded-2xl animate-pulse" />
    ),
  }
);

const PER_COLUMN = 40;

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ assigneeId?: string; from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const { assigneeId, from, to } = params;
  const tenant = await getTenant();
  const empW = employeeTenantWhere(tenant?.companyId ?? null);

  const dr = from || to ? {
    gte: from ? new Date(from) : new Date("2000-01-01"),
    lte: to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : new Date(),
  } : undefined;

  const baseWhere = {
    assignee: empW,
    ...(assigneeId ? { assigneeId } : {}),
    ...(dr ? { createdAt: dr } : {}),
  };

  const taskSelect = {
    id: true,
    title: true,
    description: true,
    status: true,
    priority: true,
    category: true,
    dueDate: true,
    createdAt: true,
    completedAt: true,
    assignee: {
      select: {
        id: true,
        firstName: true,
        lastName: true,
        avatar: true,
      },
    },
    assigner: {
      select: {
        id: true,
        firstName: true,
        lastName: true,
      },
    },
    _count: { select: { comments: true } },
  } as const;

  const orderBy = [
    { priority: "asc" as const },
    { dueDate: "asc" as const },
    { createdAt: "desc" as const },
  ];

  const [todo, inProg, review, done, employees, statusGroups, overdue, total] =
    await Promise.all([
      db.task.findMany({
        where: { ...baseWhere, status: "TODO" },
        select: taskSelect,
        orderBy,
        take: PER_COLUMN,
      }),
      db.task.findMany({
        where: { ...baseWhere, status: "IN_PROGRESS" },
        select: taskSelect,
        orderBy,
        take: PER_COLUMN,
      }),
      db.task.findMany({
        where: { ...baseWhere, status: "REVIEW" },
        select: taskSelect,
        orderBy,
        take: PER_COLUMN,
      }),
      db.task.findMany({
        where: { ...baseWhere, status: "DONE" },
        select: taskSelect,
        orderBy: [{ completedAt: "desc" }, { createdAt: "desc" }],
        take: PER_COLUMN,
      }),
      db.employee.findMany({
        where: { status: "ACTIVE", ...empW },
        select: { id: true, firstName: true, lastName: true },
        orderBy: { firstName: "asc" },
      }),
      db.task.groupBy({
        by: ["status"],
        where: baseWhere,
        _count: { _all: true },
      }),
      db.task.count({
        where: {
          ...baseWhere,
          dueDate: { lt: new Date() },
          status: { notIn: ["DONE", "CANCELLED"] },
        },
      }),
      db.task.count({ where: baseWhere }),
    ]);

  const countByStatus = Object.fromEntries(
    statusGroups.map((g) => [g.status, g._count._all])
  );
  const todoCount = countByStatus["TODO"] ?? 0;
  const inProgCount = countByStatus["IN_PROGRESS"] ?? 0;
  const doneCount = countByStatus["DONE"] ?? 0;

  return (
    <div className="space-y-4 h-full">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Task Board</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} tasks ·{" "}
            {overdue > 0 && (
              <span className="text-red-500 font-semibold">{overdue} overdue · </span>
            )}
            {todoCount} to-do · {inProgCount} in progress · {doneCount} done
            <span className="text-slate-400"> · up to {PER_COLUMN}/column</span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <AssigneeFilter
            employees={employees}
            value={assigneeId ?? ""}
            from={from}
            to={to}
          />
          <ExportCSVButton module="tasks" from={from} to={to} />
          <Link
            href="/dashboard/tasks/new"
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-4 py-2 hover:bg-blue-700 font-medium shadow-sm shadow-blue-200"
          >
            <Plus className="w-4 h-4" /> New Task
          </Link>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Date Range:</span>
        <DateRangeFilter
          from={from}
          to={to}
          extraParams={assigneeId ? { assigneeId } : {}}
        />
      </div>

      <KanbanBoard
        columns={{
          TODO: todo,
          IN_PROGRESS: inProg,
          REVIEW: review,
          DONE: done,
        }}
      />
    </div>
  );
}
