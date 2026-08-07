import { db } from "@/lib/db";
import { LeaveRequestForm } from "@/components/leave/LeaveRequestForm";
import { requirePageTenant, employeeTenantWhere, companyTenantWhere } from "@/lib/tenant";

export default async function NewLeaveRequestPage() {
  const tenant = await requirePageTenant();
  const [employees, leaveTypes] = await Promise.all([
    db.employee.findMany({
      where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
      select: { id: true, firstName: true, lastName: true, empCode: true },
      orderBy: { firstName: "asc" },
    }),
    db.leaveType.findMany({ where: { isActive: true, ...companyTenantWhere(tenant.companyId) } }),
  ]);

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">New Leave Request</h1>
        <p className="text-sm text-slate-500 mt-0.5">Submit a leave request for an employee</p>
      </div>
      <LeaveRequestForm employees={employees} leaveTypes={leaveTypes} />
    </div>
  );
}
