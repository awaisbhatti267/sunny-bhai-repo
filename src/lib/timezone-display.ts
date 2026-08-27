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
