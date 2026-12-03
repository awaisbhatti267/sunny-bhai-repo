import dynamic from "next/dynamic";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageTenant, employeeTenantWhere } from "@/lib/tenant";
import { resolveTaskAssignContext } from "@/lib/task-scope";
import { ArrowLeft } from "lucide-react";

const TaskForm = dynamic(
  () => import("@/components/tasks/TaskForm").then((m) => m.TaskForm),
  { loading: () => <div className="h-64 animate-pulse rounded-xl bg-gray-100" /> }
);

export default async function NewTaskPage() {
  const tenant = await requirePageTenant();
  const ctx = await resolveTaskAssignContext(tenant);

  const employees = await db.employee.findMany({
    where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
    select: {
      id: true, firstName: true, lastName: true,
      empCode: true, department: { select: { name: true } },
    },
    orderBy: { firstName: "asc" },
  });

  const assignees =
    ctx.scope === "COMPANY"
      ? employees
      : employees.filter((e) => ctx.assignableIds.includes(e.id));

  const lockAssigneeToSelf = ctx.scope === "SELF";
  const canAssignTeam      = ctx.scope === "TEAM";

  return (
    <div className="max-w-2xl mx-auto space-y-5">

      {/* ── Header ── */}
      <div>
        <Link href="/dashboard/tasks" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-3">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back To Tasks
        </Link>
        <h1 className="text-xl font-bold text-gray-900">New Task</h1>
        <p className="text-sm text-gray-400 mt-0.5">Create a task for yourself</p>
      </div>

      {/* ── Form card ── */}
      <div className="bg-white border border-gray-100 rounded-xl p-6">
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
    </div>
  );
}
