import { db } from "@/lib/db";
import {
  displayHoursFromPunch,
  formatCurrency,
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
import { todayLocalKey, parseLocalDateKey } from "@/lib/dates";
import { resolveCompanyTimezone } from "@/lib/timezone-display";
import { dateKeyInTimezone } from "@/lib/attendance-session";

function buildAttendanceQuery(
  base: Record<string, string | undefined>,
  updates: Record<string, string | undefined>
) {
  const qs = new URLSearchParams();

  for (const [key, value] of Object.entries(base)) {
    if (!value || key === "status" || key === "employeeId" || key === "page") continue;
    qs.set(key, value);
  }

  for (const [key, value] of Object.entries(updates)) {
    if (!value) {
      qs.delete(key);
      continue;
    }
    qs.set(key, value);
  }

  const query = qs.toString();
  return query ? `?${query}` : "";
}

export async function AttendanceContent({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string;
    from?: string;
    to?: string;
    page?: string;
    status?: string;
    employeeId?: string;
  }>;
}) {
  const params = await searchParams;
  const page = parsePageParam(params.page);
  const tenant = await getTenant();
  const viaEmp = viaEmployee(tenant?.companyId ?? null);
  const empW = employeeTenantWhere(tenant?.companyId ?? null);
  const selectedStatus = params.status && ["PRESENT", "ABSENT", "LATE", "WORK_FROM_HOME"].includes(params.status)
    ? params.status
    : null;
  const selectedEmployeeId = params.employeeId && params.employeeId !== "all" ? params.employeeId : null;

  // Heavy repairs run in background after punches — not on every page load.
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

  const where = { ...whereClause, ...viaEmp };

  // Adjust status filter for table to match card display logic
  // PRESENT card shows PRESENT + LATE
  // LATE card shows only LATE
  // ABSENT card shows only employees with NO record (truly absent)
  const statusFilter = selectedStatus === "PRESENT"
    ? { OR: [{ status: "PRESENT" }, { status: "LATE" }] }
    : selectedStatus === "LATE"
    ? { status: "LATE" }
    : {}; // For ABSENT, empty filter gets ALL records (any status)

  const attendanceQuery = {
    where: {
      ...where,
      ...statusFilter,
      ...(selectedEmployeeId ? { employeeId: selectedEmployeeId } : {}),
    },
    select: {
      id: true,
      date: true,
      checkIn: true,
      checkOut: true,
      workHours: true,
      spanHours: true,
      activeHours: true,
      overtime: true,
      status: true,
      employeeId: true,
      employee: {
        select: {
          firstName: true,
          lastName: true,
          empCode: true,
          department: { select: { name: true } },
        },
      },
    },
    orderBy: { date: "desc" as const },
    // For ABSENT, fetch all records to calculate synthetic rows correctly
    // For other statuses, paginate normally
    ...(selectedStatus !== "ABSENT" ? { take: PAGE_SIZE, skip: pageSkip(page) } : {}),
  };

  const [company, employees, attendance, total, totalEmployees, statusGroups] =
    await Promise.all([
      getCompanyForTenant(tenant?.companyId ?? null),
      db.employee.findMany({
        where: { ...empW, status: "ACTIVE" },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          empCode: true,
          basicSalary: true,
        },
        orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      }),
      db.attendance.findMany(attendanceQuery),
      db.attendance.count({
        where: {
          ...where,
          ...statusFilter,
          ...(selectedEmployeeId ? { employeeId: selectedEmployeeId } : {}),
        },
      }),
      db.employee.count({ where: { status: "ACTIVE", ...empW } }),
      db.attendance.groupBy({
        by: ["status"],
        where: {
          ...where,
          // Don't add extra filters here - let statusFilter in main query handle it
          ...(selectedEmployeeId ? { employeeId: selectedEmployeeId } : {}),
        },
        _count: { _all: true },
      }),
    ]);

  const selectedEmployee = employees.find((employee) => employee.id === selectedEmployeeId);
  const timeZone = resolveCompanyTimezone(company?.timezone);

  // Count weekdays (Monday-Friday) in the date range
  const countWeekdaysInRange = (start: Date, end: Date): number => {
    let count = 0;
    const cursor = new Date(start);
    cursor.setHours(0, 0, 0, 0);
    const endDate = new Date(end);
    endDate.setHours(23, 59, 59, 999);
    
    while (cursor <= endDate) {
      const dayOfWeek = cursor.getDay();
      // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
      // Count if Monday (1) to Friday (5)
      if (dayOfWeek >= 1 && dayOfWeek <= 5) {
        count++;
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    
    return count;
  };

  const dateKeysInRange = (() => {
    const effectiveDate = params.date ?? params.from ?? params.to ?? today;
    const start = params.from
      ? parseLocalDateKey(params.from)
      : parseLocalDateKey(effectiveDate);
    const end = params.to
      ? parseLocalDateKey(params.to)
      : parseLocalDateKey(effectiveDate);

    const dates: string[] = [];
    const cursor = new Date(start);
    cursor.setHours(0, 0, 0, 0);
    const endDate = new Date(end);
    endDate.setHours(23, 59, 59, 999);

    while (cursor <= endDate) {
      const value = new Date(cursor);
      dates.push(dateKeyInTimezone(value, timeZone));
      cursor.setDate(cursor.getDate() + 1);
    }

    return dates;
  })();

  const synthesizedAbsentRows = selectedStatus === "ABSENT"
    ? dateKeysInRange.length > 0
      ? dateKeysInRange.flatMap((dateKey) => {
          // When employee is selected, only show Mon-Fri dates for ABSENT
          if (selectedEmployeeId) {
            const [year, month, day] = dateKey.split("-").map(Number);
            const dateObj = new Date(year, month - 1, day);
            const dayOfWeek = dateObj.getDay();
            // Skip if Saturday (6) or Sunday (0)
            if (dayOfWeek === 0 || dayOfWeek === 6) {
              return [];
            }
          }

          const employeePool = selectedEmployeeId
            ? employees.filter((employee) => employee.id === selectedEmployeeId)
            : employees;

          // Business rule for ABSENT card/table:
          // employees with PRESENT, LATE, or WFH are considered present for the day.
          // manual ABSENT rows should not keep them in the "present" set and should not be shown as absent.
          const employeesWithRecords = new Set(
            attendance
              .filter((row) => {
                if (!row.date) return false;
                const rowDate = dateKeyInTimezone(row.date, timeZone);
                if (rowDate !== dateKey) return false;
                return row.status === "PRESENT" || row.status === "LATE" || row.status === "WORK_FROM_HOME";
              })
              .map((row) => row.employeeId)
          );

          return employeePool
            .filter((employee) => !employeesWithRecords.has(employee.id))
            .map((employee) => ({
              id: `absent-synthetic-${employee.id}-${dateKey}`,
              date: new Date(`${dateKey}T00:00:00`),
              checkIn: null,
              checkOut: null,
              workHours: null,
              spanHours: null,
              overtime: null,
              status: "ABSENT" as const,
              employeeId: employee.id,
              employee: {
                firstName: employee.firstName,
                lastName: employee.lastName,
                empCode: employee.empCode,
                department: { name: "—" },
              },
            }));
        })
      : []
    : [];

  const visibleAttendance = selectedStatus === "ABSENT"
    ? synthesizedAbsentRows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    : attendance;

  const visibleTotal = selectedStatus === "ABSENT" ? visibleAttendance.length : total;

  const countByStatus = Object.fromEntries(statusGroups.map(g => [g.status, g._count._all]));

  // Requested logic: present includes on-time + late, absent stays absent, late stays late-only.
  const present = (countByStatus["PRESENT"] ?? 0) + (countByStatus["LATE"] ?? 0);
  const late = countByStatus["LATE"] ?? 0;
  const wfh = countByStatus["WORK_FROM_HOME"] ?? 0;
  
  // Calculate total weekdays (Mon-Fri) in the date range for employee-specific view
  const fromDate = params.from ? parseLocalDateKey(params.from) : (params.date ? parseLocalDateKey(params.date) : new Date("2000-01-01"));
  const toDate = params.to ? parseLocalDateKey(params.to) : (params.date ? parseLocalDateKey(params.date) : new Date());
  fromDate.setHours(0, 0, 0, 0);
  toDate.setHours(23, 59, 59, 999);
  const totalWeekdays = countWeekdaysInRange(fromDate, toDate);
  
  // When employee is selected, ABSENT = Mon-Fri days with no PRESENT/LATE/WFH record
  let absent: number;
  if (selectedEmployeeId) {
    const employeePresent = present; // This already includes PRESENT + LATE for selected employee
    absent = Math.max(
      countByStatus["ABSENT"] ?? 0,
      Math.max(0, totalWeekdays - employeePresent - wfh)
    );
  } else {
    // Original logic when no employee selected
    absent = Math.max(
      countByStatus["ABSENT"] ?? 0,
      Math.max(0, totalEmployees - present - wfh)
    );
  }

  const statusCards = [
    { key: "PRESENT", label: "Present", value: present, style: "border-emerald-200 bg-emerald-50" },
    { key: "ABSENT", label: "Absent", value: absent, style: "border-red-200 bg-red-50" },
    { key: "LATE", label: "Late", value: late, style: "border-yellow-200 bg-yellow-50" },
  ];

  const clearFiltersHref = buildAttendanceQuery(
    { date: params.date, from: params.from, to: params.to },
    { status: undefined, employeeId: undefined, page: undefined }
  );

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
              {selectedEmployeeId && <input type="hidden" name="employeeId" value={selectedEmployeeId} />}
              {selectedStatus && <input type="hidden" name="status" value={selectedStatus} />}
              <button type="submit" className="text-sm bg-slate-800 text-white rounded-xl px-4 py-2 hover:bg-slate-700">Go</button>
            </form>
          )}
          <ExportCSVButton module="attendance" from={params.from} to={params.to} extraParams={selectedEmployeeId ? { employeeId: selectedEmployeeId } : {}} />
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

      <form method="get" className="bg-white border border-slate-200 rounded-xl p-3">
        <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-end gap-3">
            <div className="flex flex-col min-w-[150px] xl:w-[170px]">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">From</label>
              <input
                type="date"
                name="from"
                defaultValue={params.from ?? ""}
                className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex flex-col min-w-[150px] xl:w-[170px]">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">To</label>
              <input
                type="date"
                name="to"
                defaultValue={params.to ?? ""}
                className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex flex-col min-w-[220px]">
              <label htmlFor="attendance-employee" className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Employee</label>
              <select
                id="attendance-employee"
                name="employeeId"
                defaultValue={selectedEmployeeId ?? "all"}
                className="mt-1 w-full border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All employees</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.firstName} {employee.lastName} · {employee.empCode}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 xl:ml-auto">
            {params.date && <input type="hidden" name="date" value={params.date} />}
            {selectedStatus && <input type="hidden" name="status" value={selectedStatus} />}
            <button type="submit" className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
              Apply
            </button>
            {(selectedStatus || selectedEmployeeId || params.from || params.to) && (
              <Link
                href={clearFiltersHref || "/dashboard/attendance"}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                Clear
              </Link>
            )}
          </div>
        </div>
      </form>

      {selectedEmployee && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-200 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-800">
              {selectedEmployee.firstName} {selectedEmployee.lastName}
            </p>
            <p className="text-xs text-slate-500">{selectedEmployee.empCode}</p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-slate-500">Monthly basic salary</p>
            <p className="text-sm font-semibold text-slate-800">{formatCurrency(selectedEmployee.basicSalary)}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          {
            label: selectedEmployeeId ? "Total Active Days" : "Total Active Employees",
            value: selectedEmployeeId ? totalWeekdays : totalEmployees,
            color: "border-slate-200 bg-white",
            href: buildAttendanceQuery({ date: params.date, from: params.from, to: params.to }, { status: undefined, employeeId: undefined, page: undefined }) || "/dashboard/attendance"
          },
          ...statusCards.map((s) => ({
            label: s.label,
            value: s.value,
            color: s.style,
            href: buildAttendanceQuery(
              { date: params.date, from: params.from, to: params.to, status: selectedStatus ?? undefined, employeeId: selectedEmployeeId ?? undefined },
              { status: s.key, employeeId: selectedEmployeeId ?? undefined, page: undefined }
            ) || "/dashboard/attendance",
          })),
          { label: "Work from Home", value: wfh, color: "border-blue-200 bg-blue-50", href: buildAttendanceQuery(
            { date: params.date, from: params.from, to: params.to, status: selectedStatus ?? undefined, employeeId: selectedEmployeeId ?? undefined },
            { status: "WORK_FROM_HOME", employeeId: selectedEmployeeId ?? undefined, page: undefined }
          ) || "/dashboard/attendance" },
        ].map((s) => {
          const isActive = selectedStatus === "PRESENT" && s.label === "Present" || selectedStatus === "ABSENT" && s.label === "Absent" || selectedStatus === "LATE" && s.label === "Late" || selectedStatus === "WORK_FROM_HOME" && s.label === "Work from Home";

          return (
            <Link
              key={s.label}
              href={s.href}
              className={`rounded-xl border p-4 transition-all ${s.color} ${isActive ? "ring-2 ring-blue-500 ring-offset-1" : "hover:-translate-y-0.5 hover:shadow-sm"}`}
            >
              <p className="text-2xl font-bold text-slate-800">{s.value}</p>
              <p className="text-xs text-slate-600 mt-0.5">{s.label}</p>
            </Link>
          );
        })}
      </div>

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
            {visibleAttendance.map((a) => (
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
                        a.workHours,
                        a.activeHours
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
        {visibleAttendance.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <p className="font-medium">No attendance records for this period</p>
          </div>
        )}
      </ResponsiveTable>

      <PaginationBar
        basePath="/dashboard/attendance"
        page={page}
        total={visibleTotal}
        params={{
          date: params.date,
          from: params.from,
          to: params.to,
          status: selectedStatus ?? undefined,
          employeeId: selectedEmployeeId ?? undefined,
        }}
      />
    </div>
  );
}
