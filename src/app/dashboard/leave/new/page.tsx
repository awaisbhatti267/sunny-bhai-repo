import dynamic from "next/dynamic";
import { db } from "@/lib/db";
import {
  requirePageTenant,
  employeeTenantWhere,
  companyTenantWhere,
  getMyEmployeeId,
  isEmployeeRole,
} from "@/lib/tenant";
const LeaveRequestForm = dynamic(
  () =>
    import("@/components/leave/LeaveRequestForm").then((m) => m.LeaveRequestForm),
  { loading: () => <div className="h-64 animate-pulse rounded-xl bg-slate-100" /> }
);

export default async function NewLeaveRequestPage() {
  const tenant = await requirePageTenant();
  const employeeView = isEmployeeRole(tenant.role);
  const myEmployeeId = await getMyEmployeeId();

  const [employees, leaveTypes] = await Promise.all([
    employeeView && myEmployeeId
      ? db.employee.findMany({
          where: { id: myEmployeeId },
          select: { id: true, firstName: true, lastName: true, empCode: true },
        })
      : db.employee.findMany({
          where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
          select: { id: true, firstName: true, lastName: true, empCode: true },
          orderBy: { firstName: "asc" },
        }),
    db.leaveType.findMany({
      where: { isActive: true, ...companyTenantWhere(tenant.companyId) },
    }),
  ]);

  const lockedEmployeeId =
    employeeView && myEmployeeId ? myEmployeeId : undefined;

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">New Leave Request</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {employeeView
            ? "Submit a leave request for yourself"
            : "Submit a leave request for an employee"}
        </p>
      </div>
      <LeaveRequestForm
        employees={employees}
        leaveTypes={leaveTypes}
        lockedEmployeeId={lockedEmployeeId}
        hideEmployeeSelect={!!lockedEmployeeId}
      />
    </div>
  );
}
