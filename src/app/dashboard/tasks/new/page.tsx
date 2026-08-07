import { db } from "@/lib/db";
import { TaskForm } from "@/components/tasks/TaskForm";
import { requirePageTenant, employeeTenantWhere } from "@/lib/tenant";

export default async function NewTaskPage() {
  const tenant = await requirePageTenant();
  const employees = await db.employee.findMany({
    where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
    select: { id: true, firstName: true, lastName: true, empCode: true, department: { select: { name: true } } },
    orderBy: { firstName: "asc" },
  });

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">Assign New Task</h1>
        <p className="text-sm text-slate-500 mt-0.5">Create and assign a task to a team member</p>
      </div>
      <TaskForm employees={employees} />
    </div>
  );
}
