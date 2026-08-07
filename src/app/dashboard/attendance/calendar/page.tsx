import { db } from "@/lib/db";
import dynamic from "next/dynamic";
import { toLocalDateKey } from "@/lib/dates";
import {
  requirePageTenant,
  viaEmployee,
  employeeTenantWhere,
  assertEmployeeInTenant,
} from "@/lib/tenant";
import { notFound, redirect } from "next/navigation";

const AttendanceCalendar = dynamic(
  () =>
    import("@/components/attendance/AttendanceCalendar").then(
      (m) => m.AttendanceCalendar
    ),
  {
    loading: () => (
      <div className="h-96 bg-slate-100 rounded-2xl animate-pulse" />
    ),
  }
);

const ALL = "all";

export default async function AttendanceCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string; employeeId?: string }>;
}) {
  const params = await searchParams;
  const tenant = await requirePageTenant();
  const now = new Date();
  const month = parseInt(params.month ?? String(now.getMonth() + 1));
  const year = parseInt(params.year ?? String(now.getFullYear()));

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

  // Default first employee; use employeeId=all for company-wide month view
  let employeeId = params.employeeId;
  if (!employeeId) {
    if (employees[0]) {
      const q = new URLSearchParams({
        month: String(month),
        year: String(year),
        employeeId: employees[0].id,
      });
      redirect(`/dashboard/attendance/calendar?${q.toString()}`);
    }
  } else if (employeeId !== ALL) {
    const ok = await assertEmployeeInTenant(employeeId, tenant.companyId);
    if (!ok) notFound();
  }

  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);
  const isAll = employeeId === ALL;

  const attendance = await db.attendance.findMany({
    where: {
      ...viaEmployee(tenant.companyId),
      date: { gte: start, lte: end },
      ...(employeeId && !isAll ? { employeeId } : {}),
    },
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          empCode: true,
          department: { select: { name: true } },
        },
      },
    },
    orderBy: { date: "asc" },
    take: isAll ? 5000 : 200,
  });

  const calMap: Record<string, Record<string, (typeof attendance)[0]>> = {};
  for (const a of attendance) {
    const d = toLocalDateKey(a.date);
    if (!calMap[d]) calMap[d] = {};
    calMap[d][a.employeeId] = a;
  }

  return (
    <AttendanceCalendar
      month={month}
      year={year}
      employeeId={isAll ? ALL : employeeId ?? null}
      calMap={calMap}
      employees={employees}
    />
  );
}
