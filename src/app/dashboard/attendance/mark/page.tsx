import { db } from "@/lib/db";
import { MarkAttendanceForm } from "@/components/attendance/MarkAttendanceForm";
import { EmployeeClockCard } from "@/components/attendance/EmployeeClockCard";
import {
  requirePageTenant,
  employeeTenantWhere,
  getMyEmployeeId,
} from "@/lib/tenant";

export default async function MarkAttendancePage() {
  const tenant = await requirePageTenant();
  const myEmployeeId = await getMyEmployeeId();

  const employees = await db.employee.findMany({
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

  // Prefer putting "me" first in the list for easier self-mark
  const sorted = myEmployeeId
    ? [
        ...employees.filter((e) => e.id === myEmployeeId),
        ...employees.filter((e) => e.id !== myEmployeeId),
      ]
    : employees;

  let todayRec: {
    status: string;
    checkIn: Date | null;
    checkOut: Date | null;
  } | null = null;

  if (myEmployeeId) {
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date();
    dayEnd.setHours(23, 59, 59, 999);
    todayRec = await db.attendance.findFirst({
      where: {
        employeeId: myEmployeeId,
        date: { gte: dayStart, lte: dayEnd },
      },
      select: { status: true, checkIn: true, checkOut: true },
    });
  }

  const me = sorted.find((e) => e.id === myEmployeeId);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Mark Attendance</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Mark your own attendance, or record attendance for any employee
        </p>
      </div>

      {myEmployeeId && me ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
            My attendance today — {me.firstName} {me.lastName}
          </p>
          <EmployeeClockCard
            employeeId={myEmployeeId}
            todayStatus={todayRec?.status ?? null}
            checkIn={todayRec?.checkIn?.toISOString() ?? null}
            checkOut={todayRec?.checkOut?.toISOString() ?? null}
          />
        </div>
      ) : (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
          No employee profile is linked to your admin account, so you cannot
          clock yourself in. Link or create an employee record for this user,
          then refresh. Team mark below still works.
        </div>
      )}

      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
          Mark for team (single or all)
        </p>
        <MarkAttendanceForm
          employees={sorted}
          myEmployeeId={myEmployeeId ?? undefined}
        />
      </div>
    </div>
  );
}
