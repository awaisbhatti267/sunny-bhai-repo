import { db } from "@/lib/db";
import type { LiveEarningsResult } from "./types";
import {
  computeDayMinutesFromAttendance,
  expectedMonthPayableMinutes,
  minuteRateFromSalary,
  minutesToLabel,
  expectedDailyPayableMinutes,
} from "./schedule";
import {
  getHolidayDatesForMonth,
  loadEmployeePayrollContext,
  unpaidLeaveDaysInMonthEnhanced,
} from "./settings";
import { computeTaxFromSettings } from "./tax";
import { computeOtAmount } from "./overtime";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export async function computeLiveEarnings(
  employeeId: string,
  companyId: string,
  asOf: Date = new Date()
): Promise<LiveEarningsResult | null> {
  const ctx = await loadEmployeePayrollContext(employeeId, companyId, {
    ensureDefaults: false,
  });
  if (!ctx) return null;

  const month = asOf.getMonth() + 1;
  const year = asOf.getFullYear();
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0, 23, 59, 59);
  const todayStart = new Date(asOf);
  todayStart.setHours(0, 0, 0, 0);

  const [
    holidays,
    attendances,
    approvedOt,
    adjustments,
    payrollRecord,
    unpaidDays,
  ] = await Promise.all([
    getHolidayDatesForMonth(companyId, month, year),
    db.attendance.findMany({
      where: {
        employeeId,
        date: { gte: monthStart, lte: monthEnd },
        checkIn: { not: null },
      },
      select: {
        date: true,
        checkIn: true,
        checkOut: true,
        workHours: true,
        activeHours: true,
      },
      orderBy: { date: "asc" },
    }),
    db.overtimeRecord.findMany({
      where: {
        employeeId,
        companyId,
        status: "APPROVED",
        date: { gte: monthStart, lte: monthEnd },
      },
      select: { otAmount: true, otMinutes: true, otRate: true, date: true },
    }),
    db.payrollAdjustment.findMany({
      where: { employeeId, companyId, month, year },
      select: { type: true, amount: true, isTaxable: true },
    }),
    db.payrollRecord.findUnique({
      where: { employeeId_month_year: { employeeId, month, year } },
      select: { status: true, netPay: true },
    }),
    unpaidLeaveDaysInMonthEnhanced(employeeId, month, year),
  ]);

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

  const flags: string[] = [];
  let mtdRegularMinutes = 0;
  let todayRegularMinutes = 0;
  let todayOtMinutes = 0;
  let todayCheckIn: string | null = null;
  let todayCheckOut: string | null = null;

  for (const att of attendances) {
    if (!att.checkIn) continue;
    const isToday = att.date.getTime() === todayStart.getTime();
    // Closed days: pay from active workHours. Open today without workHours: wall to now.
    const { regularMinutes, otMinutes } = computeDayMinutesFromAttendance(
      {
        checkIn: att.checkIn,
        checkOut: att.checkOut,
        workHours: att.workHours,
        activeHours: att.activeHours,
      },
      ctx.schedule,
      asOf
    );

    if (isToday) {
      todayRegularMinutes = regularMinutes;
      todayOtMinutes = otMinutes;
      todayCheckIn = att.checkIn.toISOString();
      todayCheckOut = att.checkOut?.toISOString() ?? null;
      if (!att.checkOut) {
        flags.push("Currently checked in — amounts update on refresh");
      }
    } else if (att.checkOut) {
      mtdRegularMinutes += regularMinutes;
    } else {
      flags.push(`Missing checkout on ${att.date.toLocaleDateString()}`);
    }
  }

  const mtdOtEarned = approvedOt.reduce((s, r) => s + r.otAmount, 0);
  const mtdOtMinutesApproved = approvedOt.reduce((s, r) => s + r.otMinutes, 0);

  const todayBasicEarned = todayRegularMinutes * minuteRate;
  const todayOtEarned =
    todayOtMinutes > 0
      ? computeOtAmount(
          todayOtMinutes,
          approvedOt.find(
            (o) =>
              o.date.getTime() === todayStart.getTime()
          )?.otRate ??
            (ctx.otSettings.fixedHourlyRate ||
              minuteRate * 60 * ctx.otSettings.salaryMultiplier)
        )
      : 0;

  const mtdBasicEarned = mtdRegularMinutes * minuteRate;

  let earningAdj = 0;
  let deductionAdj = 0;
  let taxableAdj = 0;
  for (const adj of adjustments) {
    const isDed =
      adj.type === "LOAN" ||
      adj.type === "ADVANCE" ||
      adj.type === "OTHER_DEDUCTION";
    if (isDed) {
      deductionAdj += adj.amount;
    } else {
      earningAdj += adj.amount;
      if (adj.isTaxable) taxableAdj += adj.amount;
    }
  }

  const dailyRate =
    expectedMonthMinutes > 0
      ? ctx.employee.basicSalary / (expectedMonthMinutes / expectedDaily)
      : ctx.employee.basicSalary / 30;
  const leaveDeductions = unpaidDays * dailyRate;

  const mtdAllowances = earningAdj;
  const mtdDeductions = leaveDeductions + deductionAdj;

  const estimatedGross =
    mtdBasicEarned +
    todayBasicEarned +
    mtdOtEarned +
    todayOtEarned +
    mtdAllowances;

  const estimatedTaxable = Math.max(
    0,
    estimatedGross - mtdDeductions + taxableAdj
  );
  const estimatedTax = computeTaxFromSettings(
    estimatedTaxable,
    ctx.taxSettings
  );
  const estimatedNet = Math.round(
    estimatedGross - mtdDeductions - estimatedTax
  );

  const processed =
    payrollRecord != null &&
    (payrollRecord.status === "PROCESSED" ||
      payrollRecord.status === "PAID");

  return {
    isEstimate: true,
    periodLabel: `${MONTHS[month - 1]} ${year}`,
    month,
    year,
    monthlySalary: ctx.employee.basicSalary,
    currency: ctx.currency,
    schedule: ctx.schedule,
    todayCheckIn,
    todayCheckOut,
    todayWorkedLabel: minutesToLabel(todayRegularMinutes + todayOtMinutes),
    todayExpectedLabel: minutesToLabel(expectedDaily),
    todayRegularMinutes,
    todayOtMinutes,
    todayBasicEarned: Math.round(todayBasicEarned),
    todayOtEarned: Math.round(todayOtEarned),
    mtdRegularMinutes,
    mtdOtMinutesApproved,
    mtdBasicEarned: Math.round(mtdBasicEarned + todayBasicEarned),
    mtdOtEarned: Math.round(mtdOtEarned),
    mtdAllowances: Math.round(mtdAllowances),
    mtdDeductions: Math.round(mtdDeductions),
    estimatedTaxable: Math.round(estimatedTaxable),
    estimatedTax,
    estimatedGross: Math.round(estimatedGross),
    estimatedNet,
    expectedMonthMinutes,
    minuteRate,
    payrollProcessed: processed,
    finalNetPay: processed ? payrollRecord!.netPay : null,
    flags,
  };
}
