import { db } from "@/lib/db";
import { formatDate, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { EmployeeClockCard } from "./EmployeeClockCard";
type Props = {
  employeeId: string;
  companyId: string;
};

export async function EmployeeAttendanceEss({ employeeId }: Props) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(now);
  dayEnd.setHours(23, 59, 59, 999);

  const [todayRec, monthRecords, leaveAgg, pendingRegs] = await Promise.all([
    db.attendance.findFirst({
      where: {
        employeeId,
        date: { gte: dayStart, lte: dayEnd },
      },
      select: {
        status: true,
        checkIn: true,
        checkOut: true,
        workHours: true,
      },
    }),
    db.attendance.findMany({
      where: {
        employeeId,
        date: { gte: monthStart, lte: monthEnd },
      },
      select: {
        id: true,
        date: true,
        status: true,
        checkIn: true,
        checkOut: true,
        workHours: true,
      },
      orderBy: { date: "desc" },
      take: 40,
    }),
    db.leaveRequest.aggregate({
      where: {
        employeeId,
        status: "APPROVED",
        fromDate: { lte: monthEnd },
        toDate: { gte: monthStart },
      },
      _sum: { totalDays: true },
    }),
    db.attendanceRegularizationRequest.count({
      where: { employeeId, status: "PENDING" },
    }),
  ]);

  const present = monthRecords.filter((r) =>
    ["PRESENT", "WORK_FROM_HOME", "LATE"].includes(r.status)
  ).length;
  const late = monthRecords.filter((r) => r.status === "LATE").length;
  const leaveDays = leaveAgg._sum?.totalDays ?? 0;

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-slate-800">My Attendance</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Clock in/out and review your attendance this month
        </p>
      </div>

      <EmployeeClockCard
        employeeId={employeeId}
        todayStatus={todayRec?.status ?? null}
        checkIn={todayRec?.checkIn?.toISOString() ?? null}
        checkOut={todayRec?.checkOut?.toISOString() ?? null}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-amber-900">
            Attendance incomplete?
          </p>
          <p className="text-xs text-amber-800 mt-0.5">
            System slow, seminar, or manager asked laptop off — request HR
            correction with proof.
            {pendingRegs > 0 ? ` (${pendingRegs} pending)` : ""}
          </p>
        </div>
        <Link
          href="/dashboard/attendance/regularization"
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-amber-800 text-white"
        >
          <ClipboardList className="w-3.5 h-3.5" />
          Request correction
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-2xl font-bold text-emerald-700">{present}</p>
          <p className="text-xs text-emerald-700 mt-0.5">Present days</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-2xl font-bold text-amber-700">{late}</p>
          <p className="text-xs text-amber-700 mt-0.5">Late</p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
          <p className="text-2xl font-bold text-sky-700">{leaveDays}</p>
          <p className="text-xs text-sky-700 mt-0.5">Leave days</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-800">This month</h3>
        </div>
        <div className="divide-y divide-slate-100">
          {monthRecords.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
            >
              <div>
                <p className="font-medium text-slate-800">{formatDate(r.date)}</p>
                <p className="text-xs text-slate-500">
                  {r.checkIn
                    ? new Date(r.checkIn).toLocaleTimeString("en-PK", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "—"}
                  {" → "}
                  {r.checkOut
                    ? new Date(r.checkOut).toLocaleTimeString("en-PK", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "—"}
                  {r.workHours != null ? ` · ${r.workHours.toFixed(1)}h` : ""}
                </p>
              </div>
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(r.status)}`}
              >
                {r.status.replace(/_/g, " ")}
              </span>
            </div>
          ))}
          {monthRecords.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-10">
              No attendance records this month yet
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
