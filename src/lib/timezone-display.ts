/** Display timezone from Company Settings (fallback Pakistan). */
export const DEFAULT_COMPANY_TIMEZONE = "Asia/Karachi";

export function resolveCompanyTimezone(tz?: string | null): string {
  const t = (tz || "").trim();
  if (!t) return DEFAULT_COMPANY_TIMEZONE;
  try {
    // Throws RangeError if IANA id is invalid
    Intl.DateTimeFormat("en-US", { timeZone: t }).format(new Date());
    return t;
  } catch {
    return DEFAULT_COMPANY_TIMEZONE;
  }
}

/**
 * Interpret calendar date + HH:mm as company wall-clock time → UTC Date.
 * Admin enters 09:00 → stored so display in company TZ is always 09:00
 * (independent of server TZ / Vercel UTC).
 */
export function combineDateAndTimeInTimezone(
  dateKeyOrDate: string | Date,
  time: string | null | undefined,
  timeZone?: string | null
): Date | null {
  if (!time) return null;
  if (time.includes("T") || time.length > 10) {
    const d = new Date(time);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const tz = resolveCompanyTimezone(timeZone);
  let dateKey: string;
  if (
    typeof dateKeyOrDate === "string" &&
    /^\d{4}-\d{2}-\d{2}/.test(dateKeyOrDate.trim())
  ) {
    dateKey = dateKeyOrDate.trim().slice(0, 10);
  } else {
    const d =
      dateKeyOrDate instanceof Date
        ? dateKeyOrDate
        : new Date(dateKeyOrDate);
    if (Number.isNaN(d.getTime())) return null;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    dateKey = `${y}-${m}-${day}`;
  }

  const t = time.length === 5 ? `${time}:00` : time;
  const [hhRaw, mmRaw, ssRaw = "0"] = t.split(":");
  const hour = Number(hhRaw);
  const minute = Number(mmRaw);
  const second = Number(ssRaw) || 0;
  if ([hour, minute, second].some((n) => Number.isNaN(n))) return null;

  const [year, month, day] = dateKey.split("-").map(Number);
  if ([year, month, day].some((n) => Number.isNaN(n))) return null;

  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const readZoned = (ms: number) => {
    const parts = dtf.formatToParts(new Date(ms));
    const g = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? 0);
    let h = g("hour");
    if (h === 24) h = 0;
    return {
      year: g("year"),
      month: g("month"),
      day: g("day"),
      hour: h,
      minute: g("minute"),
      second: g("second"),
    };
  };

  // Start with "same numbers as UTC", then correct by TZ offset (handles DST).
  let utcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  const desiredAsUtc = utcMs;
  for (let i = 0; i < 3; i++) {
    const z = readZoned(utcMs);
    const asUtc = Date.UTC(
      z.year,
      z.month - 1,
      z.day,
      z.hour,
      z.minute,
      z.second
    );
    utcMs += desiredAsUtc - asUtc;
  }

  const result = new Date(utcMs);
  return Number.isNaN(result.getTime()) ? null : result;
}

export function formatTimeInTimezone(
  date: Date | string | null | undefined,
  timeZone?: string | null,
  withSeconds = false
): string {
  if (!date) return "—";
  const tz = resolveCompanyTimezone(timeZone);
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" as const } : {}),
  }).format(new Date(date));
}

export function formatDateInTimezone(
  date: Date | string | null | undefined,
  timeZone?: string | null
): string {
  if (!date) return "—";
  const tz = resolveCompanyTimezone(timeZone);
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: tz,
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

export function formatDateTimeInTimezone(
  date: Date | string | null | undefined,
  timeZone?: string | null
): string {
  if (!date) return "—";
  const tz = resolveCompanyTimezone(timeZone);
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: tz,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}
