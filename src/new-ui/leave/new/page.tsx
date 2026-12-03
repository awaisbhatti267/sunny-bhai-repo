import Link from "next/link";
import { db } from "@/lib/db";
import {
  requirePageTenant,
  employeeTenantWhere,
  companyTenantWhere,
  getMyEmployeeId,
  isEmployeeRole,
} from "@/lib/tenant";
import { LeaveRequestForm } from "@/components/leave/LeaveRequestForm";
import { ArrowLeft, Upload } from "lucide-react";
import { getCachedLeaveTypes } from "@/lib/org-cache";
import { getLeaveBalancesForTypes } from "@/lib/hr-rules";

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

  /* Balance data for leave type cards */
  let balances: { type: { id: string; name: string; allowedDays: number; isPaid: boolean }; allowed: number; used: number; remaining: number }[] = [];
  if (myEmployeeId) {
    const activeTypes = leaveTypes.filter((t) => t.isActive);
    const balMap = await getLeaveBalancesForTypes({
      employeeId: myEmployeeId,
      leaveTypes: activeTypes.map((t) => ({ id: t.id, allowedDays: t.allowedDays, isPaid: t.isPaid })),
      year: new Date().getFullYear(),
    });
    balances = activeTypes.map((t) => {
      const bal = balMap.get(t.id) ?? { allowed: t.allowedDays, used: 0, remaining: t.allowedDays };
      return { type: t, ...bal };
    });
  }

  const myEmployee = employees[0];
  const initials = myEmployee
    ? `${myEmployee.firstName[0]}${myEmployee.lastName[0]}`.toUpperCase()
    : "?";

  return (
    <div className="max-w-3xl mx-auto space-y-5">

      {/* ── Back + Header ── */}
      <div>
        <Link href="/dashboard/leave" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-3">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back To My Leave
        </Link>
        <h1 className="text-xl font-bold text-gray-900">New Leave Request</h1>
        <p className="text-sm text-gray-400 mt-0.5">Submit a leave request for yourself.</p>
      </div>

      {/* ── Requesting for card ── */}
      {myEmployee && (
        <div className="bg-white border border-gray-100 rounded-xl px-4 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#FFB900] flex items-center justify-center text-white text-sm font-bold shrink-0">
            {initials}
          </div>
          <div>
            <p className="text-xs text-gray-400">Requesting Leave For</p>
            <p className="text-sm font-semibold text-gray-800">
              {myEmployee.firstName} {myEmployee.lastName} · {myEmployee.empCode}
            </p>
          </div>
        </div>
      )}

      {/* ── Leave Request Form (existing backend) ── */}
      <div className="bg-white border border-gray-100 rounded-xl p-5">
        <LeaveRequestForm
          employees={employees}
          leaveTypes={leaveTypes}
          lockedEmployeeId={employeeView && myEmployeeId ? myEmployeeId : undefined}
          hideEmployeeSelect={!!(employeeView && myEmployeeId)}
        />
      </div>
    </div>
  );
}


