import { db } from "@/lib/db";
import { startOfLocalDay } from "@/lib/dates";

/** Today's row, or any open check-in (no checkout) — survives UTC date mismatch. */
export async function findTodayOrOpenAttendance(employeeId: string) {
  const dayStart = startOfLocalDay();
  const dayEnd = new Date(dayStart);
  dayEnd.setHours(23, 59, 59, 999);

  const todayRec = await db.attendance.findFirst({
    where: {
      employeeId,
      date: { gte: dayStart, lte: dayEnd },
    },
    select: {
      id: true,
      status: true,
      checkIn: true,
      checkOut: true,
      workHours: true,
      date: true,
    },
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
    select: {
      id: true,
      status: true,
      checkIn: true,
      checkOut: true,
      workHours: true,
      date: true,
    },
  });

  if (openRec) return openRec;
  return todayRec;
}
