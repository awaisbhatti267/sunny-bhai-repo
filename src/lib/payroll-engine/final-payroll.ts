import { db } from "@/lib/db";
import type { FinalPayrollLine } from "./types";
import {
  computeDayMinutesFromAttendance,
  expectedMonthPayableMinutes,
  minuteRateFromSalary,
  expectedDailyPayableMinutes,
} from "./schedule";
import {
  getHolidayDatesForMonth,
  loadEmployeePayrollContext,
  unpaidLeaveDaysInMonthEnhanced,
} from "./settings";
import { computeTaxFromSettings } from "./tax";

export async function computeFinalPayrollForEmployee(params: {
  employeeId: string;
  companyId: string;
  month: number;
  year: number;
  defaultAllowances?: number;
}): Promise<FinalPayrollLine | null> {
  const { employeeId, companyId, month, year } = params;
  const ctx = await loadEmployeePayrollContext(employeeId, companyId);
  if (!ctx) return null;

  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0, 23, 59, 59);

  const holidays = await getHolidayDatesForMonth(companyId, month, year);
  const expectedMonthMinutes = expectedMonthPayableMinutes(
    month,
    year,
    ctx.schedule,
    holidays
  );
  const minuteRate = minuteRateFromSalary(
    ctx.employee.basicSalary,
    expectedMonthMinutes
  );
  const expectedDaily = expectedDailyPayableMinutes(ctx.schedule);

  const [attendances, approvedOt, adjustments] = await Promise.all([
    db.attendance.findMany({
      where: {
        employeeId,
        date: { gte: monthStart, lte: monthEnd },
        checkIn: { not: null },
        checkOut: { not: null },
      },
    }),
    db.overtimeRecord.findMany({
      where: {
        employeeId,
        companyId,
        status: "APPROVED",
        date: { gte: monthStart, lte: monthEnd },
      },
    }),
    db.payrollAdjustment.findMany({
      where: { employeeId, companyId, month, year },
    }),
  ]);

  let totalRegularMinutes = 0;
  for (const att of attendances) {
    if (!att.checkIn || !att.checkOut) continue;
    const { regularMinutes } = computeDayMinutesFromAttendance(
      {
        checkIn: att.checkIn,
        checkOut: att.checkOut,
        workHours: att.workHours,
        activeHours: att.activeHours,
      },
      ctx.schedule
    );
    totalRegularMinutes += regularMinutes;
  }

  const basicEarned = totalRegularMinutes * minuteRate;
  const overtimePay = approvedOt.reduce((s, r) => s + r.otAmount, 0);

  let otherEarnings = params.defaultAllowances ?? 0;
  let extraDeductions = 0;
  let taxableExtra = otherEarnings;

  for (const adj of adjustments) {
    const isDed =
      adj.type === "LOAN" ||
      adj.type === "ADVANCE" ||
      adj.type === "OTHER_DEDUCTION";
    if (isDed) extraDeductions += adj.amount;
    else {
      otherEarnings += adj.amount;
      if (adj.isTaxable) taxableExtra += adj.amount;
    }
  }

  const unpaidDays = await unpaidLeaveDaysInMonthEnhanced(
    employeeId,
    month,
    year
  );
  const dailyRate =
    expectedMonthMinutes > 0
      ? ctx.employee.basicSalary / (expectedMonthMinutes / expectedDaily)
      : ctx.employee.basicSalary / 30;
  const leaveDeductions = unpaidDays * dailyRate;
  const deductions = leaveDeductions + extraDeductions;

  const gross = basicEarned + overtimePay + otherEarnings;
  const taxable = Math.max(0, gross - deductions + (taxableExtra - (params.defaultAllowances ?? 0)));
  const tax = computeTaxFromSettings(taxable, ctx.taxSettings);
  const netPay = Math.round(gross - deductions - tax);

  return {
    basicEarned: Math.round(basicEarned),
    allowances: Math.round(params.defaultAllowances ?? 0),
    overtimePay: Math.round(overtimePay),
    otherEarnings: Math.round(otherEarnings - (params.defaultAllowances ?? 0)),
    deductions: Math.round(deductions),
    tax,
    netPay,
    breakdown: {
      regularMinutes: totalRegularMinutes,
      expectedMonthMinutes,
      minuteRate,
      unpaidLeaveDays: unpaidDays,
      leaveDeductions: Math.round(leaveDeductions),
      approvedOtRecords: approvedOt.length,
    },
  };
}
