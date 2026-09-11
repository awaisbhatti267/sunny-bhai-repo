import { db } from "@/lib/db";
import { parseLocalDateKey } from "@/lib/dates";
import { employeeTenantWhere, viaEmployee } from "@/lib/tenant";

export type DayPerson = {
  id: string;
  firstName: string;
  lastName: string;
  empCode: string;
  checkIn: Date | null;
  status: string;
};

/** Same day window as Attendance Management (local midnight → 23:59:59). */
export function attendanceDayRange(dateKey: string) {
  const start = parseLocalDateKey(dateKey);
  const end = new Date(start);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/**
 * Same absent rule as Attendance page cards/table:
 * Present = PRESENT + LATE. Absent = active people with no PRESENT/LATE/WFH that day
 * (includes stored ABSENT and people with no row).
 */
export async function loadCompanyAttendanceDay(opts: {
  companyId: string;
  dateKey: string;
  timeZone: string;
}) {
  const { start, end } = attendanceDayRange(opts.dateKey);
  const [rows, active] = await Promise.all([
    db.attendance.findMany({
      where: {
        date: { gte: start, lte: end },
        ...viaEmployee(opts.companyId),
      },
      select: {
        status: true,
        checkIn: true,
        employeeId: true,
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            empCode: true,
          },
        },
      },
      take: 500,
    }),
    db.employee.findMany({
      where: { status: "ACTIVE", ...employeeTenantWhere(opts.companyId) },
      select: { id: true, firstName: true, lastName: true, empCode: true },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      take: 500,
    }),
  ]);

  const inOfficeIds = new Set(
    rows
      .filter((r) =>
        ["PRESENT", "LATE", "WORK_FROM_HOME"].includes(r.status)
      )
      .map((r) => r.employeeId)
  );

  const ofStatus = (status: string): DayPerson[] =>
    rows
      .filter((r) => r.status === status)
      .map((r) => ({
        id: r.employee.id,
        firstName: r.employee.firstName,
        lastName: r.employee.lastName,
        empCode: r.employee.empCode,
        checkIn: r.checkIn,
        status: r.status,
      }));

  const present = ofStatus("PRESENT");
  const late = ofStatus("LATE");
  const wfh = ofStatus("WORK_FROM_HOME");
  const absent: DayPerson[] = active
    .filter((e) => !inOfficeIds.has(e.id))
    .map((e) => ({
      ...e,
      checkIn: null,
      status: "ABSENT",
    }));

  return {
    dateKey: opts.dateKey,
    present,
    late,
    wfh,
    absent,
    presentCard: present.length + late.length,
  };
}
