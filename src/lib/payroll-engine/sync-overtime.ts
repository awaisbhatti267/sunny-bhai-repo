import { db } from "@/lib/db";
import {
  computeDayMinutes,
  computeDayMinutesFromAttendance,
  expectedMonthPayableMinutes,
} from "./schedule";
import {
  getHolidayDatesForMonth,
  loadEmployeePayrollContext,
} from "./settings";
import {
  computeOtAmount,
  initialOtStatus,
  resolveOtHourlyRate,
  roundOtMinutes,
} from "./overtime";

/** Create or update OT record when employee checks out (server-side). */
export async function syncOvertimeFromAttendance(params: {
  companyId: string;
  employeeId: string;
  attendanceId: string;
  checkIn: Date;
  checkOut: Date;
}) {
  const ctx = await loadEmployeePayrollContext(
    params.employeeId,
    params.companyId
  );
  if (!ctx) return;

  const day = new Date(params.checkIn);
  day.setHours(0, 0, 0, 0);

  const month = day.getMonth() + 1;
  const year = day.getFullYear();
  const holidays = await getHolidayDatesForMonth(
    params.companyId,
    month,
    year
  );
  const expectedMonthMinutes = expectedMonthPayableMinutes(
    month,
    year,
    ctx.schedule,
    holidays
  );

  const attendance = await db.attendance.findUnique({
    where: { id: params.attendanceId },
    select: { workHours: true, activeHours: true },
  });

  const { otMinutes: rawOt } = attendance
    ? computeDayMinutesFromAttendance(
        {
          checkIn: params.checkIn,
          checkOut: params.checkOut,
          workHours: attendance.workHours,
          activeHours: attendance.activeHours,
        },
        ctx.schedule
      )
    : computeDayMinutes(params.checkIn, params.checkOut, ctx.schedule);
  const otMinutes = roundOtMinutes(
    rawOt,
    ctx.otSettings.roundingMinutes
  );

  if (otMinutes < ctx.otSettings.minOtMinutes) {
    await db.overtimeRecord.deleteMany({
      where: { employeeId: params.employeeId, date: day },
    });
    await db.attendance.update({
      where: { id: params.attendanceId },
      data: { overtime: 0 },
    });
    return;
  }

  const hourlyRate = resolveOtHourlyRate(
    ctx.otSettings,
    ctx.employee.basicSalary,
    expectedMonthMinutes
  );
  const otAmount = computeOtAmount(otMinutes, hourlyRate);
  const status = initialOtStatus(ctx.otSettings, otMinutes);

  const existing = await db.overtimeRecord.findUnique({
    where: { employeeId_date: { employeeId: params.employeeId, date: day } },
  });

  const finalStatus =
    existing?.status === "APPROVED" || existing?.status === "REJECTED"
      ? existing.status
      : status;

  await db.overtimeRecord.upsert({
    where: { employeeId_date: { employeeId: params.employeeId, date: day } },
    create: {
      companyId: params.companyId,
      employeeId: params.employeeId,
      attendanceId: params.attendanceId,
      date: day,
      otMinutes,
      otRate: hourlyRate,
      otAmount,
      status: finalStatus,
    },
    update: {
      attendanceId: params.attendanceId,
      otMinutes,
      otRate: hourlyRate,
      otAmount,
      ...(finalStatus === status ? { status } : {}),
    },
  });

  await db.attendance.update({
    where: { id: params.attendanceId },
    data: { overtime: otMinutes / 60 },
  });
}
