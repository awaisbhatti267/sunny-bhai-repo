import { db } from "@/lib/db";
import {
  displayHoursFromPunch,
  formatDate,
  formatDateTime,
  formatWorkHours,
  getStatusColor,
} from "@/lib/utils";
import Link from "next/link";
import { Plus, Calendar } from "lucide-react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import {
  getMyEmployeeId,
  getTenant,
  viaEmployee,
  employeeTenantWhere,
  isEmployeeRole,
  getCompanyForTenant,
} from "@/lib/tenant";
import { EmployeeAttendanceEss } from "@/components/attendance/EmployeeAttendanceEss";
import { AttendanceStatsBoxes } from "@/components/attendance/AttendanceStatsBoxes";
import { todayLocalKey, parseLocalDateKey } from "@/lib/dates";
import { resolveCompanyTimezone } from "@/lib/timezone-display";
import { syncTodayAttendanceLateStatuses } from "@/lib/attendance-late";
import { repairAttendanceDatesToCheckInDay } from "@/lib/attendance-session";

export async function AttendanceContent({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; from?: string; to?: string; page?: string; status?: string }>;
}) {
  const params = await searchParams;
  const page = parsePageParam(params.page);
  const tenant = await getTenant();
  const viaEmp = viaEmployee(tenant?.companyId ?? null);
  const empW = employeeTenantWhere(tenant?.companyId ?? null);

  // Fix multi-day rows stuck on wrong date + LATE/PRESENT vs payroll start
  if (tenant?.companyId) {
    const company = await getCompanyForTenant(tenant.companyId);
    const tz = resolveCompanyTimezone(company?.timezone);
    await repairAttendanceDatesToCheckInDay(tenant.companyId, tz);
    await syncTodayAttendanceLateStatuses(tenant.companyId);
  }

  if (isEmployeeRole(tenant?.role)) {
    const myId = await getMyEmployeeId();
    if (!myId || !tenant?.companyId) {
      return (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
          No employee profile is linked to your account. Contact HR.
        </div>
      );
    }
    return (
      <EmployeeAttendanceEss employeeId={myId} companyId={tenant.companyId} />
    );
  }
  const today = todayLocalKey();

  let whereClause: { date: { gte: Date; lte: Date } };
  let displayLabel = "";

  if (params.from || params.to) {
    const fromDate = params.from
      ? parseLocalDateKey(params.from)
      : new Date("2000-01-01");
    const toDate = params.to ? parseLocalDateKey(params.to) : new Date();
    fromDate.setHours(0, 0, 0, 0);
    toDate.setHours(23, 59, 59, 999);
    whereClause = { date: { gte: fromDate, lte: toDate } };
    displayLabel = `${params.from ?? "start"} to ${params.to ?? "today"}`;
  } else {
    const dateStr = params.date ?? today;
    const start = parseLocalDateKey(dateStr);
    const end = new Date(start);
    end.setHours(23, 59, 59, 999);
    whereClause = { date: { gte: start, lte: end } };
    displayLabel = dateStr;
  }

  // Build where clause for table (with optional status filter)
  let where: any = { ...whereClause, ...viaEmp };
  
  // Build base where (without status filter) for stats
  const baseWhere = { ...whereClause, ...viaEmp };
  
  // Filter by status if selected (only for table display)
  if (params.status) {
    // Map status parameter to database statuses
    if (params.status === "PRESENT") {
      // Present includes both PRESENT and LATE
      where.status = { in: ["PRESENT", "LATE"] };
    } else if (params.status === "ABSENT") {
      where.status = "ABSENT";
    } else if (params.status === "LATE") {
      where.status = "LATE";
    } else if (params.status === "WORK_FROM_HOME") {
      where.status = "WORK_FROM_HOME";
    }
  }

  const [company, attendance, total, totalEmployees, statusGroups] =
    await Promise.all([
      getCompanyForTenant(tenant?.companyId ?? null),
      db.attendance.findMany({
        where,
        select: {
          id: true,
          date: true,
          checkIn: true,
          checkOut: true,
          workHours: true,
          spanHours: true,
          overtime: true,
          status: true,
          employee: {
            select: {
              firstName: true,
              lastName: true,
              empCode: true,
              department: { select: { name: true } },
            },
          },
        },
        orderBy: { date: "desc" },
        take: PAGE_SIZE,
        skip: pageSkip(page),
      }),
      db.attendance.count({ where }),
      db.employee.count({ where: { status: "ACTIVE", ...empW } }),
      db.attendance.groupBy({
        by: ["status"],
        where: baseWhere,
        _count: { _all: true },
      }),
    ]);

  const timeZone = resolveCompanyTimezone(company?.timezone);

  const countByStatus = Object.fromEntries(statusGroups.map(g => [g.status, g._count._all]));
  // Present card = anyone who showed up (on time or late). Late card stays LATE-only.
  const present =
    (countByStatus["PRESENT"] ?? 0) + (countByStatus["LATE"] ?? 0);
  const absent  = countByStatus["ABSENT"] ?? 0;
  const late    = countByStatus["LATE"] ?? 0;
  const wfh     = countByStatus["WORK_FROM_HOME"] ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Attendance Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {displayLabel} · {total} records
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {/* Quick single-date picker */}
          {!params.from && !params.to && (
            <form className="flex gap-2">
              <input
                type="date"
                name="date"
                defaultValue={params.date ?? today}
                className="text-sm border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button type="submit" className="text-sm bg-slate-800 text-white rounded-xl px-4 py-2 hover:bg-slate-700">Go</button>
            </form>
          )}
          <ExportCSVButton module="attendance" from={params.from} to={params.to} />
          <Link href="/dashboard/attendance/calendar"
            className="flex items-center gap-1.5 text-sm border border-slate-200 text-slate-700 rounded-xl px-3 py-2 hover:bg-slate-50">
            <Calendar className="w-4 h-4" /> Calendar
          </Link>
          <Link href="/dashboard/attendance/regularization"
            className="flex items-center gap-1.5 text-sm border border-amber-200 text-amber-800 bg-amber-50 rounded-xl px-3 py-2 hover:bg-amber-100">
            Attendance Fixes
          </Link>
          <Link href="/dashboard/attendance/physical"
            className="flex items-center gap-1.5 text-sm border border-slate-200 text-slate-700 rounded-xl px-3 py-2 hover:bg-slate-50">
            Physical Attendance
          </Link>
          <Link href="/dashboard/attendance/mark"
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> Mark Attendance
          </Link>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Date Range:</span>
        <DateRangeFilter from={params.from} to={params.to} />
      </div>

      {/* Stats */}
      <AttendanceStatsBoxes
        stats={[
          { label: "Total Active Employees", value: totalEmployees, status: null, color: "border-slate-200 bg-white" },
          { label: "Present", value: present, status: "PRESENT", color: "border-green-200 bg-green-50" },
          { label: "Absent", value: absent, status: "ABSENT", color: "border-red-200 bg-red-50" },
          { label: "Late", value: late, status: "LATE", color: "border-yellow-200 bg-yellow-50" },
          { label: "Work from Home", value: wfh, status: "WORK_FROM_HOME", color: "border-blue-200 bg-blue-50" },
        ]}
      />

      {/* Table */}
      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Date", "Employee", "Department", "Check In", "Check Out", "Hours", "Overtime", "Status"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {attendance.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-500 text-xs">{formatDate(a.date, timeZone)}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 bg-blue-100 rounded-full flex items-center justify-center text-xs font-semibold text-blue-700">
                      {a.employee.firstName[0]}{a.employee.lastName[0]}
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">{a.employee.firstName} {a.employee.lastName}</p>
                      <p className="text-xs text-slate-500">{a.employee.empCode}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">{a.employee.department.name}</td>
                <td className="px-4 py-3 text-slate-600">{a.checkIn ? formatDateTime(a.checkIn, timeZone) : "—"}</td>
                <td className="px-4 py-3 text-slate-600">{a.checkOut ? formatDateTime(a.checkOut, timeZone) : "—"}</td>
                <td className="px-4 py-3 text-slate-600">
                  {a.checkOut
                    ? displayHoursFromPunch(
                        a.checkIn,
                        a.checkOut,
                        a.spanHours,
                        a.workHours
                      )
                    : "—"}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {a.overtime != null && a.overtime > 0
                    ? `+${formatWorkHours(a.overtime)}`
                    : "—"}
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(a.status)}`}>
                    {a.status.replace(/_/g, " ")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {attendance.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <p className="font-medium">No attendance records for this period</p>
          </div>
        )}
      </ResponsiveTable>

      <PaginationBar
        basePath="/dashboard/attendance"
        page={page}
        total={total}
        params={{ date: params.date, from: params.from, to: params.to }}
      />
    </div>
  );
}
