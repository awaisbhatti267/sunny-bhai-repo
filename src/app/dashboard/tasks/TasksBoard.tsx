import { db } from "@/lib/db";
import dynamic from "next/dynamic";
import { AssigneeFilter } from "@/components/tasks/AssigneeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { employeeTenantWhere, requirePageTenant } from "@/lib/tenant";
import { resolveTaskAssignContext } from "@/lib/task-scope";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";

const KanbanBoard = dynamic(
  () => import("@/components/tasks/KanbanBoard").then((m) => m.KanbanBoard),
  {
    loading: () => (
      <div className="h-96 bg-slate-100 rounded-2xl animate-pulse" />
    ),
  }
);

const PER_COLUMN = 40;

type Props = {
  assigneeId?: string;
  from?: string;
  to?: string;
};

export async function TasksBoard({ assigneeId, from, to }: Props) {
  const tenant = await requirePageTenant();
  const empW = employeeTenantWhere(tenant.companyId);
  const ctx = await resolveTaskAssignContext(tenant);

  const dr =
    from || to
      ? {
          gte: from ? new Date(from) : new Date("2000-01-01"),
          lte: to
            ? (() => {
                const d = new Date(to);
                d.setHours(23, 59, 59, 999);
                return d;
              })()
            : new Date(),
        }
      : undefined;

  const scopeWhere: Prisma.TaskWhereInput =
    ctx.scope === "COMPANY"
      ? { assignee: empW }
      : ctx.scope === "TEAM" && ctx.myEmployeeId
        ? {
            OR: [
              { assigneeId: { in: ctx.assignableIds } },
              { assignedById: ctx.myEmployeeId },
            ],
          }
        : ctx.myEmployeeId
          ? {
              OR: [
                { assigneeId: ctx.myEmployeeId },
                { assignedById: ctx.myEmployeeId },
              ],
            }
          : { id: "__none__" };

  const filterAssigneeIds =
    ctx.scope === "COMPANY"
      ? null
      : ctx.assignableIds;

  const baseWhere: Prisma.TaskWhereInput = {
    ...scopeWhere,
    ...(assigneeId
      ? {
          assigneeId:
            !filterAssigneeIds || filterAssigneeIds.includes(assigneeId)
              ? assigneeId
              : "__none__",
        }
      : {}),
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

  // Trimmed: 1 list + groupBy + overdue + employees (was 8 queries)
  const [tasks, employees, statusGroups, overdue] = await Promise.all([
    db.task.findMany({
      where: {
        ...baseWhere,
        status: { in: ["TODO", "IN_PROGRESS", "REVIEW", "DONE"] },
      },
      select: taskSelect,
      orderBy: [
        { priority: "asc" },
        { dueDate: "asc" },
        { createdAt: "desc" },
      ],
      take: PER_COLUMN * 4,
    }),
    db.employee.findMany({
      where: {
        status: "ACTIVE",
        ...empW,
        ...(filterAssigneeIds
          ? { id: { in: filterAssigneeIds } }
          : {}),
      },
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
  ]);

  const columns = {
    TODO: [] as typeof tasks,
    IN_PROGRESS: [] as typeof tasks,
    REVIEW: [] as typeof tasks,
    DONE: [] as typeof tasks,
  };

  for (const task of tasks) {
    const key = task.status as keyof typeof columns;
    if (columns[key] && columns[key].length < PER_COLUMN) {
      columns[key].push(task);
    }
  }

  // DONE prefers recently completed
  columns.DONE.sort((a, b) => {
    const ac = a.completedAt?.getTime() ?? 0;
    const bc = b.completedAt?.getTime() ?? 0;
    return bc - ac;
  });

  const countByStatus = Object.fromEntries(
    statusGroups.map((g) => [g.status, g._count._all])
  );
  const todoCount = countByStatus["TODO"] ?? 0;
  const inProgCount = countByStatus["IN_PROGRESS"] ?? 0;
  const doneCount = countByStatus["DONE"] ?? 0;
  const total = statusGroups.reduce((sum, g) => sum + g._count._all, 0);

  return (
    <>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Task Board</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {ctx.scope === "TEAM"
              ? "Your team tasks · "
              : ctx.scope === "SELF"
                ? "Your tasks · "
                : ""}
            {total} tasks ·{" "}
            {overdue > 0 && (
              <span className="text-red-500 font-semibold">
                {overdue} overdue ·{" "}
              </span>
            )}
            {todoCount} to-do · {inProgCount} in progress · {doneCount} done
            <span className="text-slate-400"> · up to {PER_COLUMN}/column</span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {(ctx.scope === "COMPANY" || ctx.scope === "TEAM") && (
            <Link
              href="/dashboard/tasks/daily"
              className="flex items-center gap-1.5 text-sm border border-sky-200 bg-sky-50 text-sky-800 rounded-xl px-4 py-2 hover:bg-sky-100 font-medium"
            >
              Daily Cards
            </Link>
          )}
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

      <KanbanBoard columns={columns} />
    </>
  );
}
