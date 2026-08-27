import { db } from "@/lib/db";
import { parseLocalDateKey } from "@/lib/dates";
import {
  resolveCompanyTimezone,
  DEFAULT_COMPANY_TIMEZONE,
} from "@/lib/timezone-display";
import { todayKeyInTimezone } from "@/lib/attendance-late";

/** YYYY-MM-DD for a punch instant in company timezone. */
export function dateKeyInTimezone(
  date: Date | string,
  timeZone?: string | null
): string {
  const tz = resolveCompanyTimezone(timeZone ?? DEFAULT_COMPANY_TIMEZONE);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(date));
}

/** Attendance.date is local midnight from parseLocalDateKey. */
export function storedAttendanceDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Midnight Date for the calendar day of check-in (attendance.date). */
export function attendanceDayFromCheckIn(
  checkIn: Date,
  timeZone?: string | null
): Date {
  return parseLocalDateKey(dateKeyInTimezone(checkIn, timeZone));
}

export function isCheckInOnToday(
  checkIn: Date,
  timeZone?: string | null
): boolean {
  const tz = resolveCompanyTimezone(timeZone);
  return dateKeyInTimezone(checkIn, tz) === todayKeyInTimezone(tz);
}

/**
 * Move rows whose attendance.date ≠ check-in calendar day onto the check-in day.
 * Frees "today" so employee can clock in again after a multi-day session.
 */
export async function repairAttendanceDatesToCheckInDay(
  companyId: string,
  timeZone?: string | null
): Promise<number> {
  const tz = resolveCompanyTimezone(timeZone);
  const rows = await db.attendance.findMany({
    where: {
      companyId,
      checkIn: { not: null },
    },
    select: {
      id: true,
      employeeId: true,
      date: true,
      checkIn: true,
      checkOut: true,
      workHours: true,
      spanHours: true,
      overtime: true,
      status: true,
    },
    take: 800,
    orderBy: { checkIn: "desc" },
  });

  let fixed = 0;
  for (const row of rows) {
    if (!row.checkIn) continue;
    const punchKey = dateKeyInTimezone(row.checkIn, tz);
    const storedKey = storedAttendanceDayKey(row.date);
    if (punchKey === storedKey) continue;

    const correctDay = parseLocalDateKey(punchKey);

    const conflict = await db.attendance.findFirst({
      where: {
        employeeId: row.employeeId,
        date: correctDay,
        NOT: { id: row.id },
      },
      select: {
        id: true,
        checkIn: true,
        checkOut: true,
      },
    });

    if (conflict) {
      if (!conflict.checkOut && row.checkOut) {
        await db.attendance.update({
          where: { id: conflict.id },
          data: {
            checkIn: conflict.checkIn ?? row.checkIn,
            checkOut: row.checkOut,
            workHours: row.workHours,
            spanHours: row.spanHours,
            overtime: row.overtime,
            status: row.status,
          },
        });
        await db.attendance.delete({ where: { id: row.id } });
        fixed += 1;
        continue;
      }
      if (conflict.checkIn && conflict.checkOut) {
        await db.attendance.delete({ where: { id: row.id } });
        fixed += 1;
      }
      continue;
    }

    await db.attendance.update({
      where: { id: row.id },
      data: { date: correctDay },
    });
    fixed += 1;
  }

  return fixed;
}
