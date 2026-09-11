import { db } from "@/lib/db";
import { parseLocalDateKey } from "@/lib/dates";
import {
  getCompanyLatePolicy,
  isLateCheckIn,
  syncTodayAttendanceLateStatuses,
} from "@/lib/attendance-late";
import { calcOvertime } from "@/lib/hr-rules";
import { revalidateModule } from "@/lib/revalidate";
import { employeeTenantWhere, getCompanyForTenant } from "@/lib/tenant";

export const ATTENDANCE_BULK_MAX = 500;

function combineDateTime(
  dateInput: string | Date,
  time?: string | null
): Date | null {
  if (!time) return null;
  if (time.includes("T") || time.length > 10) return new Date(time);
  const d = dateInput instanceof Date ? dateInput : parseLocalDateKey(String(dateInput));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const t = time.length === 5 ? `${time}:00` : time;
  return new Date(`${y}-${m}-${day}T${t}`);
}

function dayFromInput(date: string | Date): Date {
  if (date instanceof Date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  return parseLocalDateKey(String(date).slice(0, 10));
}

export type BulkAttendanceInput = {
  companyId: string;
  employeeIds: string[];
  date: string | Date;
  checkIn?: string | null;
  checkOut?: string | null;
  status?: string | null;
  notes?: string | null;
};

export type BulkAttendanceResult =
  | {
      ok: true;
      marked: number;
      skippedLeave: number;
      skippedNotInTenant: number;
      status: string;
    }
  | { ok: false; message: string };

/** Same write as POST /api/attendance/bulk and markAttendanceBulkAction. */
export async function markCompanyAttendanceBulk(
  input: BulkAttendanceInput
): Promise<BulkAttendanceResult> {
  const ids = [...new Set(input.employeeIds)].slice(0, ATTENDANCE_BULK_MAX);
  if (ids.length === 0) {
    return { ok: false, message: "At least one employee is required" };
  }

  const day = dayFromInput(input.date);
  const dayEnd = new Date(day);
  dayEnd.setHours(23, 59, 59, 999);

  const inTenant = await db.employee.findMany({
    where: {
      id: { in: ids },
      ...employeeTenantWhere(input.companyId),
    },
    select: { id: true },
  });
  const allowedIds = inTenant.map((e) => e.id);
  if (allowedIds.length === 0) {
    return { ok: false, message: "No valid employees in your company" };
  }

  const onLeave = await db.leaveRequest.findMany({
    where: {
      employeeId: { in: allowedIds },
      status: "APPROVED",
      fromDate: { lte: dayEnd },
      toDate: { gte: day },
    },
    select: { employeeId: true },
  });
  const leaveSet = new Set(onLeave.map((l) => l.employeeId));
  const markIds = allowedIds.filter((id) => !leaveSet.has(id));

  const company = await getCompanyForTenant(input.companyId);
  const workingHours = company?.workingHours ?? 8;
  const latePolicy = await getCompanyLatePolicy(input.companyId);
  const checkInDate = combineDateTime(day, input.checkIn);
  const checkOutDate = combineDateTime(day, input.checkOut);

  let workHours: number | null = null;
  let overtime: number | null = null;
  let finalStatus = input.status || "PRESENT";
  if (checkInDate && checkOutDate) {
    workHours =
      (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60);
    overtime = calcOvertime(workHours, workingHours);
  }
  if (
    checkInDate &&
    isLateCheckIn(checkInDate, latePolicy) &&
    finalStatus === "PRESENT"
  ) {
    finalStatus = "LATE";
  }

  if (markIds.length > 0) {
    await db.$transaction([
      db.attendance.deleteMany({
        where: { employeeId: { in: markIds }, date: day },
      }),
      db.attendance.createMany({
        data: markIds.map((employeeId) => ({
          employeeId,
          companyId: input.companyId,
          date: day,
          checkIn: checkInDate,
          checkOut: checkOutDate,
          workHours,
          overtime,
          status: finalStatus,
          notes: input.notes || null,
        })),
      }),
    ]);
  }

  await syncTodayAttendanceLateStatuses(input.companyId);
  revalidateModule("attendance");
  return {
    ok: true,
    marked: markIds.length,
    skippedLeave: leaveSet.size,
    skippedNotInTenant: ids.length - allowedIds.length,
    status: finalStatus,
  };
}
