import { db } from "@/lib/db";
import dynamic from "next/dynamic";
import { AssigneeFilter } from "@/components/tasks/AssigneeFilter";
import { AdminTaskViewNav } from "@/components/tasks/AdminTaskViewNav";
import { TeamTaskViewNav } from "@/components/tasks/TeamTaskViewNav";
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

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  HR_MANAGER: "HR Manager / Head of HR",
  HR: "HR",
  DEPT_HEAD: "Dept. Head",
  EMPLOYEE: "Employee",
  RECRUITER: "Recruiter",
  FINANCE: "Finance",
};

type Props = {
  assigneeId?: string;
  from?: string;
  to?: string;
  view?: string;
  role?: string;
  departmentId?: string;
  position?: string;
};

export async function TasksBoard({
  assigneeId,
  from,
  to,
  view,
  role,
  departmentId,
  position,
}: Props) {
  const tenant = await requirePageTenant();
  const empW = employeeTenantWhere(tenant.companyId);
  const ctx = await resolveTaskAssignContext(tenant);
  const isAdminNavigator = ctx.scope === "COMPANY";
  const isTeamNavigator = ctx.scope === "TEAM";

  /** Direct reports + self only (never company-wide, even if assign role is wider). */
  const teamMemberIds: string[] = isTeamNavigator
    ? (
        await db.employee.findMany({
          where: {
            status: "ACTIVE",
            ...empW,
            OR: [
              ...(ctx.myEmployeeId ? [{ id: ctx.myEmployeeId }] : []),
              ...(ctx.myEmployeeId
                ? [{ managerId: ctx.myEmployeeId }]
                : []),
            ],
          },
          select: { id: true },
        })
      ).map((e) => e.id)
    : [];

  /** Admin: default mine; filters unlock company / role / dept / employee */
  const adminBrowse: "mine" | "all" | "role" | "department" | "position" | "employee" =
    !isAdminNavigator
      ? "mine"
      : view === "all"
        ? "all"
        : view === "role" && role
          ? "role"
          : view === "department" && departmentId
            ? "department"
            : view === "position" && position === "intern"
              ? "position"
              : view === "employee" && assigneeId
                ? "employee"
                : assigneeId
                  ? "employee"
                  : "mine";

  /**
   * PM / TL: default mine; view=team = all under them;
   * view=employee + assigneeId = that report's board (must be in team).
   */
  const teamBrowse: "mine" | "team" | "employee" = !isTeamNavigator
    ? "mine"
    : view === "team"
      ? "team"
      : view === "employee" &&
          assigneeId &&
          teamMemberIds.includes(assigneeId)
        ? "employee"
        : assigneeId && teamMemberIds.includes(assigneeId)
          ? "employee"
          : "mine";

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

  const myTaskWhere: Prisma.TaskWhereInput = ctx.myEmployeeId
    ? {
        OR: [
          { assigneeId: ctx.myEmployeeId },
          { assignedById: ctx.myEmployeeId },
        ],
      }
    : { id: "__none__" };

  const teamAllWhere: Prisma.TaskWhereInput =
    ctx.myEmployeeId
      ? {
          OR: [
            { assigneeId: { in: teamMemberIds } },
            { assignedById: ctx.myEmployeeId },
          ],
        }
      : { id: "__none__" };

  let scopeWhere: Prisma.TaskWhereInput;
  if (isAdminNavigator) {
    scopeWhere =
      adminBrowse === "all"
        ? { assignee: empW }
        : adminBrowse === "mine"
          ? myTaskWhere
          : { assignee: empW };
  } else if (isTeamNavigator) {
    scopeWhere =
      teamBrowse === "team"
        ? teamAllWhere
        : teamBrowse === "employee"
          ? { assignee: empW }
          : myTaskWhere;
  } else {
    scopeWhere = ctx.myEmployeeId ? myTaskWhere : { id: "__none__" };
  }

  const filterAssigneeIds = isAdminNavigator
    ? null
    : isTeamNavigator
      ? teamMemberIds
      : ctx.assignableIds;

  const adminSlice: Prisma.TaskWhereInput =
    isAdminNavigator && adminBrowse === "role"
      ? { assignee: { user: { role } } }
      : isAdminNavigator && adminBrowse === "department"
        ? { assignee: { departmentId } }
        : isAdminNavigator && adminBrowse === "position"
          ? {
              assignee: {
                position: {
                  title: { contains: "intern", mode: "insensitive" },
                },
              },
            }
          : {};

  let resolvedAssigneeId: string | undefined;
  if (isAdminNavigator) {
    if (adminBrowse === "employee" && assigneeId) {
      resolvedAssigneeId = assigneeId;
    } else if (
      adminBrowse === "all" ||
      adminBrowse === "role" ||
      adminBrowse === "department" ||
      adminBrowse === "position"
    ) {
      resolvedAssigneeId = assigneeId;
    }
  } else if (isTeamNavigator) {
    if (teamBrowse === "employee" && assigneeId) {
      resolvedAssigneeId = assigneeId;
    }
  } else {
    resolvedAssigneeId = assigneeId;
  }

  const baseWhere: Prisma.TaskWhereInput = {
    ...scopeWhere,
    ...adminSlice,
    ...(resolvedAssigneeId
      ? {
          assigneeId:
            !filterAssigneeIds ||
            filterAssigneeIds.includes(resolvedAssigneeId)
              ? resolvedAssigneeId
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

  const needTeamEmployees = isTeamNavigator;
  const needAdminExtras = isAdminNavigator;

  const [
    tasks,
    employees,
    statusGroups,
    overdue,
    departments,
    adminEmployees,
    teamEmployees,
  ] = await Promise.all([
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
        ...(filterAssigneeIds ? { id: { in: filterAssigneeIds } } : {}),
        ...(isAdminNavigator && adminBrowse === "department" && departmentId
          ? { departmentId }
          : {}),
        ...(isAdminNavigator && adminBrowse === "role" && role
          ? { user: { role } }
          : {}),
        ...(isAdminNavigator && adminBrowse === "position"
          ? {
              position: {
                title: { contains: "intern", mode: "insensitive" },
              },
            }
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
    needAdminExtras
      ? db.department.findMany({
          where: { companyId: tenant.companyId },
          select: { id: true, name: true, code: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    needAdminExtras
      ? db.employee.findMany({
          where: { status: "ACTIVE", ...empW },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            empCode: true,
            departmentId: true,
            department: { select: { name: true } },
            position: { select: { title: true } },
            user: { select: { role: true } },
          },
          orderBy: { firstName: "asc" },
          take: 500,
        })
      : Promise.resolve([]),
    needTeamEmployees
      ? db.employee.findMany({
          where: {
            status: "ACTIVE",
            id: { in: teamMemberIds },
            ...empW,
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            empCode: true,
            position: { select: { title: true } },
          },
          orderBy: { firstName: "asc" },
        })
      : Promise.resolve([]),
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

  let activeLabel = "My tasks";
  if (isAdminNavigator) {
    if (adminBrowse === "all") activeLabel = "All company";
    else if (adminBrowse === "role" && role)
      activeLabel = ROLE_LABELS[role] ?? role;
    else if (adminBrowse === "department" && departmentId)
      activeLabel =
        departments.find((d) => d.id === departmentId)?.name ?? "Department";
    else if (adminBrowse === "position") activeLabel = "Intern";
    else if (adminBrowse === "employee" && resolvedAssigneeId) {
      const emp = adminEmployees.find((e) => e.id === resolvedAssigneeId);
      activeLabel = emp
        ? `${emp.firstName} ${emp.lastName}`
        : "Employee";
    } else activeLabel = "My tasks";
  } else if (isTeamNavigator) {
    if (teamBrowse === "team") activeLabel = "All team";
    else if (teamBrowse === "employee" && resolvedAssigneeId) {
      const emp = teamEmployees.find((e) => e.id === resolvedAssigneeId);
      activeLabel = emp
        ? `${emp.firstName} ${emp.lastName}`
        : "Team member";
    } else activeLabel = "My tasks";
  }

  const subtitlePrefix = isAdminNavigator
    ? adminBrowse === "mine"
      ? "Your tasks · "
      : `${activeLabel} · `
    : isTeamNavigator
      ? teamBrowse === "mine"
        ? "Your tasks · "
        : `${activeLabel} · `
      : "Your tasks · ";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {isAdminNavigator ? (
            <AdminTaskViewNav
              departments={departments}
              employees={adminEmployees.map((e) => ({
                id: e.id,
                firstName: e.firstName,
                lastName: e.lastName,
                empCode: e.empCode,
                departmentId: e.departmentId,
                departmentName: e.department.name,
                positionTitle: e.position.title,
                role: e.user?.role ?? "EMPLOYEE",
              }))}
              from={from}
              to={to}
              activeLabel={activeLabel}
              view={view}
              role={role}
              departmentId={departmentId}
              position={position}
              assigneeId={resolvedAssigneeId}
            />
          ) : isTeamNavigator ? (
            <TeamTaskViewNav
              teamEmployees={teamEmployees.map((e) => ({
                id: e.id,
                firstName: e.firstName,
                lastName: e.lastName,
                empCode: e.empCode,
                positionTitle: e.position.title,
              }))}
              myEmployeeId={ctx.myEmployeeId}
              from={from}
              to={to}
              activeLabel={activeLabel}
              view={view}
              assigneeId={resolvedAssigneeId}
            />
          ) : (
            <h1 className="text-xl font-bold text-slate-800">Task Board</h1>
          )}
          <p className="mt-0.5 text-sm text-slate-500">
            {subtitlePrefix}
            {total} tasks ·{" "}
            {overdue > 0 && (
              <span className="font-semibold text-red-500">
                {overdue} overdue ·{" "}
              </span>
            )}
            {todoCount} to-do · {inProgCount} in progress · {doneCount} done
            <span className="text-slate-400"> · up to {PER_COLUMN}/column</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(ctx.scope === "COMPANY" || ctx.scope === "TEAM") && (
            <Link
              href="/dashboard/tasks/daily"
              className="flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-800 hover:bg-sky-100"
            >
              Daily Cards
            </Link>
          )}
          <AssigneeFilter
            employees={employees}
            value={resolvedAssigneeId ?? ""}
            from={from}
            to={to}
            extraParams={{
              ...(view ? { view } : {}),
              ...(role ? { role } : {}),
              ...(departmentId ? { departmentId } : {}),
              ...(position ? { position } : {}),
            }}
          />
          <ExportCSVButton module="tasks" from={from} to={to} />
          <Link
            href="/dashboard/tasks/new"
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-blue-200 hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> New Task
          </Link>
        </div>
      </div>

      <KanbanBoard columns={columns} />
    </>
  );
}
