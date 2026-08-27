import { db } from "@/lib/db";
import { startOfLocalDay } from "@/lib/dates";
import {
  isCheckInOnToday,
  dateKeyInTimezone,
  storedAttendanceDayKey,
} from "@/lib/attendance-session";
import { resolveCompanyTimezone } from "@/lib/timezone-display";
import { todayKeyInTimezone } from "@/lib/attendance-late";

const attendanceSelect = {
  id: true,
  status: true,
  checkIn: true,
  checkOut: true,
  workHours: true,
  spanHours: true,
  activeHours: true,
  date: true,
  companyId: true,
} as const;

/**
 * Card / presence resolution:
 * 1) Today's open session
 * 2) Any older open session (forgot checkout — must clock out first)
 * 3) Today's completed row ONLY if check-in was today (not a multi-day row stuck on today)
 */
export async function findTodayOrOpenAttendance(
  employeeId: string,
  timeZone?: string | null
) {
  const tz = resolveCompanyTimezone(timeZone);
  const todayKey = todayKeyInTimezone(tz);
  const dayStart = startOfLocalDay();
  const dayEnd = new Date(dayStart);
  dayEnd.setHours(23, 59, 59, 999);

  const todayRec = await db.attendance.findFirst({
    where: {
      employeeId,
      date: { gte: dayStart, lte: dayEnd },
    },
    select: attendanceSelect,
  });

  if (todayRec?.checkIn && !todayRec.checkOut) {
    return todayRec;
  }

  const openRec = await db.attendance.findFirst({
    where: {
      employeeId,
      checkIn: { not: null },
      checkOut: null,
    },
    orderBy: { checkIn: "desc" },
    select: attendanceSelect,
  });

  if (openRec) return openRec;

  // Completed today — only if punch started today (not mis-dated multi-day close)
  if (
    todayRec?.checkIn &&
    todayRec.checkOut &&
    isCheckInOnToday(todayRec.checkIn, tz)
  ) {
    return todayRec;
  }

  // Also accept todayRec if stored date key matches today and check-in day matches
  if (
    todayRec?.checkIn &&
    todayRec.checkOut &&
    storedAttendanceDayKey(todayRec.date) === todayKey &&
    dateKeyInTimezone(todayRec.checkIn, tz) === todayKey
  ) {
    return todayRec;
  }

  return null;
}
