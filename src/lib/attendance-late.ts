import { db } from "@/lib/db";
import { parseLocalDateKey } from "@/lib/dates";
import { ensurePayrollDefaults } from "@/lib/payroll-engine/settings";
import { timeToMinutes } from "@/lib/payroll-engine/schedule";
import {
  DEFAULT_COMPANY_TIMEZONE,
  resolveCompanyTimezone,
} from "@/lib/timezone-display";

export type LatePolicy = {
  startTime: string;
  timeZone: string;
};

/** Minutes from midnight in a given IANA timezone. */
export function minutesInTimezone(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: resolveCompanyTimezone(timeZone),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  let hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  if (hour === 24) hour = 0;
  return hour * 60 + minute;
}

/** Calendar YYYY-MM-DD in company timezone. */
export function todayKeyInTimezone(timeZone?: string | null): string {
  const tz = resolveCompanyTimezone(timeZone);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Late vs Present from Payroll Work schedule startTime + company timezone.
 * On-time at exactly startTime; any minute after = LATE.
 */
export function isLateCheckIn(
  checkIn: Date,
  opts?: { startTime?: string | null; timeZone?: string | null }
): boolean {
  const startTime = (opts?.startTime || "09:30").trim() || "09:30";
  const timeZone = resolveCompanyTimezone(
    opts?.timeZone ?? DEFAULT_COMPANY_TIMEZONE
  );
  const startMins = timeToMinutes(startTime);
  const punchMins = minutesInTimezone(checkIn, timeZone);
  return punchMins > startMins;
}

/** Load startTime from default WorkSchedule + company timezone. */
export async function getCompanyLatePolicy(
  companyId: string
): Promise<LatePolicy> {
  await ensurePayrollDefaults(companyId);
  const [company, schedule] = await Promise.all([
    db.company.findUnique({
      where: { id: companyId },
      select: { timezone: true },
    }),
    db.workSchedule.findFirst({
      where: { companyId, isDefault: true },
      select: { startTime: true },
    }),
  ]);
  return {
    startTime: schedule?.startTime || "09:30",
    timeZone: resolveCompanyTimezone(company?.timezone),
  };
}

/**
 * Fix today's PRESENT/LATE rows to match current payroll schedule
 * (so already-saved punches like 10:01 become LATE when start is 09:30).
 */
export async function syncTodayAttendanceLateStatuses(
  companyId: string
): Promise<number> {
  const policy = await getCompanyLatePolicy(companyId);
  const dayKey = todayKeyInTimezone(policy.timeZone);
  const dayStart = parseLocalDateKey(dayKey);
  const dayEnd = new Date(dayStart);
  dayEnd.setHours(23, 59, 59, 999);

  const rows = await db.attendance.findMany({
    where: {
      companyId,
      date: { gte: dayStart, lte: dayEnd },
      checkIn: { not: null },
      status: { in: ["PRESENT", "LATE"] },
    },
    select: { id: true, checkIn: true, status: true },
  });

  let updated = 0;
  for (const row of rows) {
    if (!row.checkIn) continue;
    const next = isLateCheckIn(row.checkIn, policy) ? "LATE" : "PRESENT";
    if (row.status === next) continue;
    await db.attendance.update({
      where: { id: row.id },
      data: { status: next },
    });
    updated += 1;
  }
  return updated;
}
