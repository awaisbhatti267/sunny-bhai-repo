import { db } from "@/lib/db";
import { calendarDays } from "@/lib/hr-rules";
import type {
  OvertimeSettingsDTO,
  TaxSettingsDTO,
  WorkScheduleDTO,
} from "./types";
import { DEFAULT_TAX_BRACKETS } from "./tax";

export function parseWorkingDays(json: string): number[] {
  try {
    const arr = JSON.parse(json) as number[];
    return Array.isArray(arr) ? arr : [1, 2, 3, 4, 5];
  } catch {
    return [1, 2, 3, 4, 5];
  }
}

export function toWorkScheduleDTO(row: {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  workingDays: string;
  isNightShift: boolean;
}): WorkScheduleDTO {
  return {
    id: row.id,
    name: row.name,
    startTime: row.startTime,
    endTime: row.endTime,
    breakMinutes: row.breakMinutes,
    workingDays: parseWorkingDays(row.workingDays),
    isNightShift: row.isNightShift,
  };
}

export function toOvertimeSettingsDTO(row: {
  method: string;
  fixedHourlyRate: number;
  salaryMultiplier: number;
  weekdayRate: number | null;
  weekendRate: number | null;
  holidayRate: number | null;
  minOtMinutes: number;
  roundingMinutes: number;
  requiresApproval: boolean;
  autoApproveUnderMinutes: number;
}): OvertimeSettingsDTO {
  return {
    method: row.method as OvertimeSettingsDTO["method"],
    fixedHourlyRate: row.fixedHourlyRate,
    salaryMultiplier: row.salaryMultiplier,
    weekdayRate: row.weekdayRate,
    weekendRate: row.weekendRate,
    holidayRate: row.holidayRate,
    minOtMinutes: row.minOtMinutes,
    roundingMinutes: row.roundingMinutes,
    requiresApproval: row.requiresApproval,
    autoApproveUnderMinutes: row.autoApproveUnderMinutes,
  };
}

export function toTaxSettingsDTO(row: {
  taxYear: number;
  method: string;
  flatRate: number | null;
  fixedMonthlyTax: number | null;
  taxFreeThreshold: number;
  bracketsJson: string;
}): TaxSettingsDTO {
  let brackets = DEFAULT_TAX_BRACKETS;
  try {
    const parsed = JSON.parse(row.bracketsJson) as { limit: number; rate: number }[];
    if (Array.isArray(parsed) && parsed.length > 0) brackets = parsed;
  } catch {
    /* default */
  }
  return {
    taxYear: row.taxYear,
    method: row.method as TaxSettingsDTO["method"],
    flatRate: row.flatRate,
    fixedMonthlyTax: row.fixedMonthlyTax,
    taxFreeThreshold: row.taxFreeThreshold,
    brackets,
  };
}

/** Ensure default payroll config exists for a company. */
export async function ensurePayrollDefaults(companyId: string) {
  const [schedule, ot, tax] = await Promise.all([
    db.workSchedule.findFirst({
      where: { companyId, isDefault: true },
    }),
    db.overtimeSettings.findUnique({ where: { companyId } }),
    db.taxSettings.findUnique({ where: { companyId } }),
  ]);

  if (!schedule) {
    await db.workSchedule.create({
      data: {
        companyId,
        name: "Default",
        startTime: "09:30",
        endTime: "17:00",
        breakMinutes: 50,
        workingDays: "[1,2,3,4,5]",
        isDefault: true,
      },
    });
  }

  if (!ot) {
    await db.overtimeSettings.create({
      data: { companyId },
    });
  }

  if (!tax) {
    await db.taxSettings.create({
      data: {
        companyId,
        taxYear: new Date().getFullYear(),
        bracketsJson: JSON.stringify(DEFAULT_TAX_BRACKETS),
      },
    });
  }
}

export async function loadEmployeePayrollContext(
  employeeId: string,
  companyId: string,
  opts?: { ensureDefaults?: boolean }
) {
  if (opts?.ensureDefaults !== false) {
    await ensurePayrollDefaults(companyId);
  }

  // Match by user.companyId too — denormalized Employee.companyId can be null on older rows
  const employee = await db.employee.findFirst({
    where: {
      id: employeeId,
      OR: [{ companyId }, { user: { companyId } }],
    },
    select: {
      id: true,
      basicSalary: true,
      workScheduleId: true,
      joiningDate: true,
    },
  });
  if (!employee) return null;

  const [scheduleRow, otRow, taxRow, company] = await Promise.all([
    employee.workScheduleId
      ? db.workSchedule.findUnique({ where: { id: employee.workScheduleId } })
      : db.workSchedule.findFirst({
          where: { companyId, isDefault: true },
        }),
    db.overtimeSettings.findUnique({ where: { companyId } }),
    db.taxSettings.findUnique({ where: { companyId } }),
    db.company.findUnique({
      where: { id: companyId },
      select: { currency: true, timezone: true },
    }),
  ]);

  if (!scheduleRow || !otRow || !taxRow) return null;

  return {
    employee,
    schedule: toWorkScheduleDTO(scheduleRow),
    otSettings: toOvertimeSettingsDTO(otRow),
    taxSettings: toTaxSettingsDTO(taxRow),
    currency: company?.currency ?? "PKR",
  };
}

/** Unpaid leave days in month using approvedPayImpact or leave type default. */
export async function unpaidLeaveDaysInMonthEnhanced(
  employeeId: string,
  month: number,
  year: number
): Promise<number> {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0, 23, 59, 59);

  const leaves = await db.leaveRequest.findMany({
    where: {
      employeeId,
      status: "APPROVED",
      fromDate: { lte: monthEnd },
      toDate: { gte: monthStart },
    },
    include: { leaveType: { select: { isPaid: true } } },
  });

  let days = 0;
  for (const leave of leaves) {
    const impact =
      leave.approvedPayImpact ??
      (leave.leaveType.isPaid ? "PAID" : "UNPAID");
    if (impact === "PAID") continue;

    const from = leave.fromDate < monthStart ? monthStart : leave.fromDate;
    const to = leave.toDate > monthEnd ? monthEnd : leave.toDate;
    days += calendarDays(from, to);
  }
  return days;
}

export async function getHolidayDatesForMonth(
  companyId: string,
  month: number,
  year: number
): Promise<Date[]> {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0, 23, 59, 59);
  const holidays = await db.holiday.findMany({
    where: { companyId },
    select: { date: true, isRecurring: true },
  });
  const out: Date[] = [];
  for (const h of holidays) {
    const hd = new Date(h.date);
    if (h.isRecurring) {
      hd.setFullYear(year);
    }
    if (hd >= monthStart && hd <= monthEnd) out.push(hd);
  }
  return out;
}
