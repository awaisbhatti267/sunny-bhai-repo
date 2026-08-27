import { db } from "@/lib/db";
import { startOfLocalDay } from "@/lib/dates";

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
 * Same rule everywhere (card / presence / mark):
 * 1) Today's open session
 * 2) Any older open session (forgot checkout)
 * 3) Today's completed row
 */
export async function findTodayOrOpenAttendance(employeeId: string) {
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
  return todayRec;
}
