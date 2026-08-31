import dynamic from "next/dynamic";
import { db } from "@/lib/db";
import {
  requirePageTenant,
  employeeTenantWhere,
} from "@/lib/tenant";
import { resolveTaskAssignContext } from "@/lib/task-scope";

const TaskForm = dynamic(
  () => import("@/components/tasks/TaskForm").then((m) => m.TaskForm),
  { loading: () => <div className="h-64 animate-pulse rounded-xl bg-slate-100" /> }
);

type EmpOption = {
  id: string;
  firstName: string;
  lastName: string;
  empCode: string;
  department: { name: string };
};

export default async function NewTaskPage() {
  const tenant = await requirePageTenant();
  const ctx = await resolveTaskAssignContext(tenant);

  const employees: EmpOption[] = await db.employee.findMany({
    where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      empCode: true,
      department: { select: { name: true } },
    },
    orderBy: { firstName: "asc" },
  });

  const assignees =
    ctx.scope === "COMPANY"
      ? employees
      : employees.filter((e) => ctx.assignableIds.includes(e.id));

  const lockAssigneeToSelf = ctx.scope === "SELF";
  const canAssignTeam = ctx.scope === "TEAM";

  const title =
    ctx.scope === "COMPANY"
      ? "Assign New Task"
      : canAssignTeam
        ? "Assign Team Task"
        : "New Task";

  const subtitle =
    ctx.scope === "COMPANY"
      ? "Create and assign a task to a team member"
      : canAssignTeam
        ? `As ${ctx.positionTitle || "Team Lead / Project Manager"}, assign to yourself or your direct reports`
        : "Create a task for yourself";

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">{title}</h1>
        <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>
        {canAssignTeam && assignees.length <= 1 && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-3">
            No direct reports found. Ask HR/Admin to set you as <strong>Manager</strong> on
            your team members&apos; employee profiles.
          </p>
        )}
        {canAssignTeam && assignees.length > 1 && (
          <p className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 mt-3">
            <strong>✓ Task assignment active:</strong> You can assign tasks to yourself and {assignees.length - 1} team member(s) who report to you.
          </p>
        )}
      </div>
      <TaskForm
        employees={
          ctx.scope === "COMPANY"
            ? employees
            : employees.filter((e) => e.id === ctx.myEmployeeId)
        }
        assignees={assignees}
        lockAssigneeToSelf={lockAssigneeToSelf}
        defaultAssigneeId={ctx.myEmployeeId ?? undefined}
        defaultAssignedById={ctx.myEmployeeId ?? undefined}
        lockAssignedByToSelf={ctx.scope !== "COMPANY"}
        teamAssignHint={
          canAssignTeam
            ? "You can assign to yourself or employees who report to you"
            : undefined
        }
      />
    </div>
  );
}
