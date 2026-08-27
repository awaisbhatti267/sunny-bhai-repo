import { db } from "@/lib/db";
import {
  displayHoursFromPunch,
  formatClockTime,
  formatDate,
  getStatusColor,
} from "@/lib/utils";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { findTodayOrOpenAttendance } from "@/lib/attendance-today";
import { getCompanyForTenant } from "@/lib/tenant";
import { resolveCompanyTimezone } from "@/lib/timezone-display";
import { EmployeeClockCard } from "./EmployeeClockCard";

type Props = {
  employeeId: string;
  companyId: string;
};

export async function EmployeeAttendanceEss({ employeeId, companyId }: Props) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
    23,
    59,
    59,
    999
  );

  const company = await getCompanyForTenant(companyId);
  const timeZone = resolveCompanyTimezone(company?.timezone);
  const { repairAttendanceDatesToCheckInDay } = await import(
    "@/lib/attendance-session"
  );
  await repairAttendanceDatesToCheckInDay(companyId, timeZone);

  const [todayRec, monthRecords, leaveAgg, pendingRegs] = await Promise.all([
    findTodayOrOpenAttendance(employeeId, timeZone),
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
        spanHours: true,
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
    <div className="w-full space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-800">My Attendance</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Clock in/out and review your attendance this month
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-stretch">
        <div className="xl:col-span-5">
          <EmployeeClockCard
            employeeId={employeeId}
            todayStatus={todayRec?.status ?? null}
            checkIn={todayRec?.checkIn?.toISOString() ?? null}
            checkOut={todayRec?.checkOut?.toISOString() ?? null}
            sessionDate={todayRec?.date ? todayRec.date.toISOString() : null}
            timeZone={timeZone}
          />
        </div>

        <div className="flex min-h-0 flex-col gap-4 xl:col-span-7">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-2xl font-bold text-emerald-700">{present}</p>
              <p className="mt-0.5 text-xs text-emerald-700">Present days</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-2xl font-bold text-amber-700">{late}</p>
              <p className="mt-0.5 text-xs text-amber-700">Late</p>
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
              <p className="text-2xl font-bold text-sky-700">{leaveDays}</p>
              <p className="mt-0.5 text-xs text-sky-700">Leave days</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-amber-900">
                Attendance incomplete?
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                System slow, seminar, or manager asked laptop off — request HR
                correction with proof.
                {pendingRegs > 0 ? ` (${pendingRegs} pending)` : ""}
              </p>
            </div>
            <Link
              href="/dashboard/attendance/regularization"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-800 px-3 py-2 text-xs font-semibold text-white"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Request correction
            </Link>
          </div>

          <div className="flex min-h-[280px] flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-3">
              <h3 className="text-sm font-semibold text-slate-800">
                This month
              </h3>
            </div>
            <div className="max-h-[min(28rem,55vh)] flex-1 divide-y divide-slate-100 overflow-y-auto">
              {monthRecords.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800">
                      {formatDate(r.date, timeZone)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatClockTime(r.checkIn, timeZone)}
                      {" → "}
                      {formatClockTime(r.checkOut, timeZone)}
                      {r.checkOut
                        ? ` · ${displayHoursFromPunch(r.checkIn, r.checkOut, r.spanHours, r.workHours)}`
                        : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${getStatusColor(r.status)}`}
                  >
                    {r.status.replace(/_/g, " ")}
                  </span>
                </div>
              ))}
              {monthRecords.length === 0 && (
                <p className="px-5 py-12 text-center text-sm text-slate-500">
                  No attendance records this month yet
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
