import { db } from "@/lib/db";
import { parseLocalDateKey, toLocalDateKey } from "@/lib/dates";
import { revalidateModule } from "@/lib/revalidate";

function isUniqueConflict(err: unknown): boolean {
  if (typeof err === "object" && err && "code" in err) {
    return String((err as { code: unknown }).code) === "P2002";
  }
  return err instanceof Error && /unique/i.test(err.message);
}

function codeFromName(name: string, max: number): string {
  const raw = name.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (raw || "ITEM").slice(0, max);
}

/** Same create as POST /api/holidays. Local calendar day; no duplicate on that date. */
export async function createCompanyHoliday(input: {
  companyId: string;
  name: string;
  date: string | Date;
  isRecurring?: boolean;
}) {
  const name = input.name.trim();
  if (name.length < 2) {
    return { ok: false as const, message: "Holiday name is required" };
  }
  const dateKey =
    input.date instanceof Date
      ? toLocalDateKey(input.date)
      : String(input.date).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return { ok: false as const, message: "Holiday date is required (YYYY-MM-DD)" };
  }
  const day = parseLocalDateKey(dateKey);
  const windowStart = new Date(day);
  windowStart.setDate(windowStart.getDate() - 1);
  const windowEnd = new Date(day);
  windowEnd.setDate(windowEnd.getDate() + 1);
  windowEnd.setHours(23, 59, 59, 999);

  const nearby = await db.holiday.findMany({
    where: {
      companyId: input.companyId,
      date: { gte: windowStart, lte: windowEnd },
    },
    select: { id: true, name: true, date: true },
  });
  const clash = nearby.find((h) => toLocalDateKey(h.date) === dateKey);
  if (clash) {
    return {
      ok: false as const,
      message: `Already a holiday on ${dateKey} (${clash.name}).`,
    };
  }

  try {
    const holiday = await db.holiday.create({
      data: {
        companyId: input.companyId,
        name,
        date: day,
        isRecurring: !!input.isRecurring,
      },
    });
    revalidateModule("holidays");
    return { ok: true as const, holiday };
  } catch (err) {
    if (isUniqueConflict(err)) {
      return {
        ok: false as const,
        message: `Already a holiday on ${dateKey}.`,
      };
    }
    return { ok: false as const, message: "Failed to create holiday" };
  }
}

/** Same create as POST /api/settings/departments. */
export async function createCompanyDepartment(input: {
  companyId: string;
  name: string;
  code?: string | null;
  description?: string | null;
}) {
  const name = input.name.trim();
  if (name.length < 2) {
    return { ok: false as const, message: "Department name is required" };
  }
  const code = (input.code?.trim() || codeFromName(name, 8)).toUpperCase();
  try {
    const dept = await db.department.create({
      data: {
        name,
        code,
        description: input.description?.trim() || null,
        companyId: input.companyId,
      },
    });
    revalidateModule("settings");
    return { ok: true as const, dept };
  } catch (err) {
    if (isUniqueConflict(err)) {
      return {
        ok: false as const,
        message: "Department code already exists",
      };
    }
    return { ok: false as const, message: "Failed to create department" };
  }
}

/** Same create as POST /api/settings/leave-types. */
export async function createCompanyLeaveType(input: {
  companyId: string;
  name: string;
  description?: string | null;
  daysAllowed?: number | null;
  isPaid?: boolean;
}) {
  const name = input.name.trim();
  if (name.length < 2) {
    return { ok: false as const, message: "Leave type name is required" };
  }
  const code = name.toUpperCase().replace(/\s+/g, "_").slice(0, 6);
  try {
    const lt = await db.leaveType.create({
      data: {
        name,
        code,
        description: input.description?.trim() || null,
        allowedDays: input.daysAllowed && input.daysAllowed > 0 ? input.daysAllowed : 15,
        isPaid: input.isPaid ?? true,
        companyId: input.companyId,
      },
    });
    revalidateModule("settings");
    return { ok: true as const, lt };
  } catch (err) {
    if (isUniqueConflict(err)) {
      return {
        ok: false as const,
        message: "A leave type with that code already exists",
      };
    }
    return { ok: false as const, message: "Failed to create leave type" };
  }
}
