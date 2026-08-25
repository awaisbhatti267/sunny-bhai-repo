/** Local YYYY-MM-DD (avoids UTC shift from toISOString in PKT/etc). */
export function toLocalDateKey(d: Date | string | number = new Date()): string {
  const date = d instanceof Date ? d : new Date(d);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Today as local YYYY-MM-DD. */
export function todayLocalKey(): string {
  return toLocalDateKey(new Date());
}

/** Parse YYYY-MM-DD as local midnight (never UTC). */
export function parseLocalDateKey(key: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!match) {
    const d = new Date(key);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const day = Number(match[3]);
  return new Date(y, m - 1, day, 0, 0, 0, 0);
}

export function startOfLocalDay(d = new Date()): Date {
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  return day;
}
