import type { WorkScheduleDTO } from "./types";

/** Parse "HH:mm" to minutes from midnight. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function minutesToLabel(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = Math.round(totalMinutes % 60);
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
}

/** Gross span between start and end (handles night shift crossing midnight). */
export function grossSpanMinutes(schedule: WorkScheduleDTO): number {
  const start = timeToMinutes(schedule.startTime);
  let end = timeToMinutes(schedule.endTime);
  if (schedule.isNightShift && end <= start) {
    end += 24 * 60;
  }
  return Math.max(0, end - start);
}

/** Expected payable minutes per working day after break. */
export function expectedDailyPayableMinutes(schedule: WorkScheduleDTO): number {
  return Math.max(0, grossSpanMinutes(schedule) - schedule.breakMinutes);
}

export function isWorkingDay(date: Date, workingDays: number[]): boolean {
  const dow = date.getDay() === 0 ? 7 : date.getDay();
  return workingDays.includes(dow);
}

/** Count working days in calendar month excluding holidays. */
export function countWorkingDaysInMonth(
  month: number,
  year: number,
  schedule: WorkScheduleDTO,
  holidayDates: Date[] = []
): number {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);
  let count = 0;
  const cursor = new Date(monthStart);
  while (cursor <= monthEnd) {
    if (isWorkingDay(cursor, schedule.workingDays)) {
      const isHol = holidayDates.some(
        (h) =>
          h.getFullYear() === cursor.getFullYear() &&
          h.getMonth() === cursor.getMonth() &&
          h.getDate() === cursor.getDate()
      );
      if (!isHol) count += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

export function expectedMonthPayableMinutes(
  month: number,
  year: number,
  schedule: WorkScheduleDTO,
  holidayDates: Date[] = []
): number {
  const days = countWorkingDaysInMonth(month, year, schedule, holidayDates);
  return days * expectedDailyPayableMinutes(schedule);
}

export function minuteRateFromSalary(
  monthlySalary: number,
  expectedMonthMinutes: number
): number {
  if (expectedMonthMinutes <= 0 || monthlySalary <= 0) return 0;
  return monthlySalary / expectedMonthMinutes;
}

/**
 * Compute payable minutes from a raw span (wall clock or active presence minutes).
 * Break deducted when span >= 50% of expected gross span.
 */
export function computeDayMinutesFromSpan(
  spanMinutesRaw: number,
  schedule: WorkScheduleDTO
): {
  spanMinutes: number;
  payableMinutes: number;
  regularMinutes: number;
  otMinutes: number;
} {
  const spanMinutes = Math.max(0, spanMinutesRaw);
  const grossSpan = grossSpanMinutes(schedule);
  const expectedDaily = expectedDailyPayableMinutes(schedule);

  let payableMinutes = spanMinutes;
  if (spanMinutes >= grossSpan * 0.5) {
    payableMinutes = Math.max(0, spanMinutes - schedule.breakMinutes);
  }

  const regularMinutes = Math.min(payableMinutes, expectedDaily);
  const otMinutes = Math.max(0, payableMinutes - expectedDaily);

  return { spanMinutes, payableMinutes, regularMinutes, otMinutes };
}

/**
 * Compute payable minutes from check-in/out (server timestamps).
 * Break deducted when span >= 50% of expected gross span.
 */
export function computeDayMinutes(
  checkIn: Date,
  checkOut: Date | null,
  schedule: WorkScheduleDTO,
  now: Date = new Date()
): {
  spanMinutes: number;
  payableMinutes: number;
  regularMinutes: number;
  otMinutes: number;
} {
  const end = checkOut ?? now;
  const spanMinutes = Math.max(
    0,
    (end.getTime() - checkIn.getTime()) / (1000 * 60)
  );
  return computeDayMinutesFromSpan(spanMinutes, schedule);
}

/**
 * Prefer attendance.workHours / activeHours (presence) when set; else punch span.
 */
export function computeDayMinutesFromAttendance(
  att: {
    checkIn: Date;
    checkOut: Date | null;
    workHours?: number | null;
    activeHours?: number | null;
  },
  schedule: WorkScheduleDTO,
  now: Date = new Date()
): {
  spanMinutes: number;
  payableMinutes: number;
  regularMinutes: number;
  otMinutes: number;
} {
  const hours = att.workHours ?? att.activeHours;
  if (hours != null && Number.isFinite(hours) && hours >= 0) {
    return computeDayMinutesFromSpan(hours * 60, schedule);
  }
  return computeDayMinutes(att.checkIn, att.checkOut, schedule, now);
}
