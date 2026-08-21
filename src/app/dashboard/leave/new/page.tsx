import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, CalendarPlus } from "lucide-react";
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
  { loading: () => <div className="h-64 animate-pulse rounded-2xl bg-slate-100" /> }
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
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2.5 text-xl font-bold text-slate-800">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-gradient-to-b from-sky-50 to-white text-sky-700 shadow-[0_1px_2px_rgba(14,165,233,0.12),inset_0_1px_0_rgba(255,255,255,0.9)]">
              <CalendarPlus className="h-[18px] w-[18px]" />
            </span>
            New Leave Request
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {employeeView
              ? "Submit a leave request for yourself"
              : "Submit a leave request for an employee"}
          </p>
        </div>
        <Link
          href="/dashboard/leave"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Leave
        </Link>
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
