import { db } from "@/lib/db";

/** Calendar-day inclusive count. */
export function calendarDays(from: Date, to: Date): number {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

function sameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function sameMonthDay(a: Date, b: Date): boolean {
  return a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Leave days charged after excluding company holidays (incl. recurring). */
export async function leaveChargeableDays(
  from: Date,
  to: Date,
  companyId: string
): Promise<number> {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  const total = calendarDays(start, end);
  if (total < 1) return 0;

  const holidays = await db.holiday.findMany({
    where: { companyId },
    select: { date: true, isRecurring: true },
  });
  if (holidays.length === 0) return total;

  let hits = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    const isHoliday = holidays.some((h) => {
      const hd = new Date(h.date);
      return h.isRecurring
        ? sameMonthDay(hd, cursor)
        : sameCalendarDay(hd, cursor);
    });
    if (isHoliday) hits += 1;
    cursor.setDate(cursor.getDate() + 1);
  }
  return Math.max(0, total - hits);
}

export type LeaveBalance = {
  allowed: number;
  /** APPROVED days in year (for encashment / F&F). */
  usedApproved: number;
  /** PENDING days reserved so remaining updates before HR approves. */
  usedPending: number;
  /** usedApproved + usedPending */
  used: number;
  /** Year pool left after approved + pending. */
  remaining: number;
  /** APPROVED + PENDING days overlapping the current calendar month. */
  usedThisMonth: number;
  isPaid: boolean;
  year: number;
  month: number;
};

const emptyBalance = (year: number, month: number): LeaveBalance => ({
  allowed: 0,
  usedApproved: 0,
  usedPending: 0,
  used: 0,
  remaining: 0,
  usedThisMonth: 0,
  isPaid: true,
  year,
  month,
});

function overlapsMonth(
  from: Date,
  to: Date,
  monthStart: Date,
  monthEnd: Date
) {
  return from <= monthEnd && to >= monthStart;
}

/** Year pool balance; PENDING reserves days so cards update on each request. */
export async function getLeaveBalance(params: {
  employeeId: string;
  leaveTypeId: string;
  year?: number;
  /** 1–12; defaults to current month (for usedThisMonth). */
  month?: number;
}): Promise<LeaveBalance> {
  const now = new Date();
  const year = params.year ?? now.getFullYear();
  const month = params.month ?? now.getMonth() + 1;

  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year, 11, 31, 23, 59, 59);
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0, 23, 59, 59);

  // 2 round-trips (was 4): leave type + one row fetch for aggregates
  const [leaveType, rows] = await Promise.all([
    db.leaveType.findUnique({
      where: { id: params.leaveTypeId },
      select: { allowedDays: true, isPaid: true },
    }),
    db.leaveRequest.findMany({
      where: {
        employeeId: params.employeeId,
        leaveTypeId: params.leaveTypeId,
        status: { in: ["APPROVED", "PENDING"] },
        fromDate: { lte: yearEnd },
        toDate: { gte: yearStart },
      },
      select: {
        status: true,
        totalDays: true,
        fromDate: true,
        toDate: true,
      },
    }),
  ]);

  if (!leaveType) return emptyBalance(year, month);

  let usedApproved = 0;
  let usedPending = 0;
  let usedThisMonth = 0;
  for (const r of rows) {
    const days = r.totalDays || 0;
    if (r.status === "APPROVED") usedApproved += days;
    else if (r.status === "PENDING") usedPending += days;
    if (overlapsMonth(r.fromDate, r.toDate, monthStart, monthEnd)) {
      usedThisMonth += days;
    }
  }

  const used = usedApproved + usedPending;
  const remaining = Math.max(0, leaveType.allowedDays - used);

  return {
    allowed: leaveType.allowedDays,
    usedApproved,
    usedPending,
    used,
    remaining,
    usedThisMonth,
    isPaid: leaveType.isPaid,
    year,
    month,
  };
}

/**
 * Batch balances for many leave types in **one** leave-request query
 * (+ in-memory leave type metadata). Used by LeaveBalanceBoard.
 */
export async function getLeaveBalancesForTypes(params: {
  employeeId: string;
  leaveTypes: {
    id: string;
    allowedDays: number;
    isPaid: boolean;
  }[];
  year?: number;
  month?: number;
}): Promise<Map<string, LeaveBalance>> {
  const now = new Date();
  const year = params.year ?? now.getFullYear();
  const month = params.month ?? now.getMonth() + 1;
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year, 11, 31, 23, 59, 59);
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0, 23, 59, 59);

  const typeIds = params.leaveTypes.map((t) => t.id);
  const out = new Map<string, LeaveBalance>();
  for (const t of params.leaveTypes) {
    out.set(t.id, {
      allowed: t.allowedDays,
      usedApproved: 0,
      usedPending: 0,
      used: 0,
      remaining: t.allowedDays,
      usedThisMonth: 0,
      isPaid: t.isPaid,
      year,
      month,
    });
  }
  if (typeIds.length === 0) return out;

  const rows = await db.leaveRequest.findMany({
    where: {
      employeeId: params.employeeId,
      leaveTypeId: { in: typeIds },
      status: { in: ["APPROVED", "PENDING"] },
      fromDate: { lte: yearEnd },
      toDate: { gte: yearStart },
    },
    select: {
      leaveTypeId: true,
      status: true,
      totalDays: true,
      fromDate: true,
      toDate: true,
    },
  });

  for (const r of rows) {
    const bal = out.get(r.leaveTypeId);
    if (!bal) continue;
    const days = r.totalDays || 0;
    if (r.status === "APPROVED") bal.usedApproved += days;
    else if (r.status === "PENDING") bal.usedPending += days;
    if (overlapsMonth(r.fromDate, r.toDate, monthStart, monthEnd)) {
      bal.usedThisMonth += days;
    }
  }

  for (const bal of out.values()) {
    bal.used = bal.usedApproved + bal.usedPending;
    bal.remaining = Math.max(0, bal.allowed - bal.used);
  }
  return out;
}

/** True when leave type is typically long-duration (maternity / unpaid / etc.). */
export function isLongLeaveType(name: string, allowedDays: number): boolean {
  if (allowedDays >= 30) return true;
  return /matern|patern|unpaid|sabbatical|long/i.test(name);
}

export async function hasOverlappingLeave(params: {
  employeeId: string;
  fromDate: Date;
  toDate: Date;
  excludeId?: string;
}): Promise<boolean> {
  const overlap = await db.leaveRequest.findFirst({
    where: {
      employeeId: params.employeeId,
      status: { in: ["PENDING", "APPROVED"] },
      fromDate: { lte: params.toDate },
      toDate: { gte: params.fromDate },
      ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
    },
    select: { id: true },
  });
  return !!overlap;
}

export async function hasApprovedLeaveOnDate(
  employeeId: string,
  date: Date
): Promise<boolean> {
  const dayStart = new Date(date);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(date);
  dayEnd.setHours(23, 59, 59, 999);

  const leave = await db.leaveRequest.findFirst({
    where: {
      employeeId,
      status: "APPROVED",
      fromDate: { lte: dayEnd },
      toDate: { gte: dayStart },
    },
    select: { id: true },
  });
  return !!leave;
}

/** Overtime hours above company working hours. */
export function calcOvertime(workHours: number, workingHours: number): number {
  return Math.max(0, workHours - workingHours);
}

/** Mark LATE if check-in after 09:00 local (date portion of checkIn). */
export function isLateCheckIn(checkIn: Date): boolean {
  const hours = checkIn.getHours();
  const minutes = checkIn.getMinutes();
  return hours > 9 || (hours === 9 && minutes > 0);
}

export function calcHourlyRate(basicSalary: number): number {
  return basicSalary / 240;
}

/**
 * Approximate Pakistan monthly income tax on taxable salary (simplified slabs).
 * Annualize monthly * 12, apply FY-style progressive slabs, divide by 12.
 */
export function calcTax(monthlyTaxable: number): number {
  const annual = Math.max(0, monthlyTaxable) * 12;
  const slabs: [number, number][] = [
    [600000, 0],
    [1200000, 0.05],
    [2200000, 0.15],
    [3200000, 0.25],
    [4100000, 0.3],
    [Infinity, 0.35],
  ];
  let tax = 0;
  let prev = 0;
  for (const [limit, rate] of slabs) {
    const chunk = Math.min(annual, limit) - prev;
    if (chunk > 0) tax += chunk * rate;
    if (annual <= limit) break;
    prev = limit;
  }
  return Math.round(tax / 12);
}

/** Suggested F&F: 1 month basic + unpaid leave encashment stub (unused paid leave * daily). */
export function suggestSettlement(params: {
  basicSalary: number;
  unusedPaidLeaveDays: number;
  noticePeriodDays?: number;
}): number {
  const daily = params.basicSalary / 30;
  const leaveEncash = daily * Math.max(0, params.unusedPaidLeaveDays);
  const notice =
    params.noticePeriodDays && params.noticePeriodDays > 0
      ? daily * Math.min(params.noticePeriodDays, 30)
      : 0;
  return Math.round(params.basicSalary + leaveEncash + notice * 0.25);
}

export const DEFAULT_CLEARANCE_ITEMS = [
  { id: "it", label: "IT assets returned", done: false, owner: "IT" },
  { id: "finance", label: "Finance clearance", done: false, owner: "Finance" },
  { id: "hr", label: "HR documents signed", done: false, owner: "HR" },
  { id: "access", label: "System access revoked", done: false, owner: "IT" },
];

export async function unpaidLeaveDaysInMonth(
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
      leaveType: { isPaid: false },
    },
    select: { fromDate: true, toDate: true, totalDays: true },
  });

  let days = 0;
  for (const leave of leaves) {
    const from = leave.fromDate < monthStart ? monthStart : leave.fromDate;
    const to = leave.toDate > monthEnd ? monthEnd : leave.toDate;
    days += calendarDays(from, to);
  }
  return days;
}

export async function overtimeHoursInMonth(
  employeeId: string,
  month: number,
  year: number
): Promise<number> {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0, 23, 59, 59);

  const agg = await db.attendance.aggregate({
    where: {
      employeeId,
      date: { gte: monthStart, lte: monthEnd },
    },
    _sum: { overtime: true },
  });

  return agg._sum.overtime ?? 0;
}

export async function nextEmpCode(companyId: string): Promise<string> {
  const count = await db.employee.count({
    where: { user: { companyId } },
  });
  return `EMP-${String(count + 1).padStart(3, "0")}`;
}
