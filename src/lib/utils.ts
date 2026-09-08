import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  DEFAULT_COMPANY_TIMEZONE,
  formatDateInTimezone,
  formatDateTimeInTimezone,
  formatTimeInTimezone,
} from "@/lib/timezone-display";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = "PKR") {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
  }).format(amount);
}

/** Date label in company timezone (Settings → Timezone). */
export function formatDate(
  date: Date | string | null | undefined,
  timeZone: string | null | undefined = DEFAULT_COMPANY_TIMEZONE
) {
  return formatDateInTimezone(date, timeZone);
}

/** Date + time in company timezone (Settings → Timezone). */
export function formatDateTime(
  date: Date | string | null | undefined,
  timeZone: string | null | undefined = DEFAULT_COMPANY_TIMEZONE
) {
  return formatDateTimeInTimezone(date, timeZone);
}

/** Time only in company timezone. */
export function formatClockTime(
  date: Date | string | null | undefined,
  timeZone: string | null | undefined = DEFAULT_COMPANY_TIMEZONE,
  withSeconds = false
) {
  return formatTimeInTimezone(date, timeZone, withSeconds);
}

/** Wall-clock work length: "7h 30m" (never cryptic 0.4h). */
export function formatWorkHours(hours: number | null | undefined): string {
  if (hours == null || Number.isNaN(hours)) return "—";
  const totalMins = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0 && m === 0) return "0m";
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Prefer paid/active workHours; fall back to wall span. */
export function displayAttendanceHours(
  spanHours: number | null | undefined,
  workHours?: number | null | undefined
): string {
  return formatWorkHours(workHours ?? spanHours);
}

/**
 * Prefer stored active work hours (presence), then activeHours, then wall punch span.
 */
export function displayHoursFromPunch(
  checkIn: Date | string | null | undefined,
  checkOut: Date | string | null | undefined,
  spanHours?: number | null,
  workHours?: number | null,
  activeHours?: number | null
): string {
  const paid = workHours ?? activeHours;
  if (paid != null && Number.isFinite(paid) && paid >= 0) {
    return formatWorkHours(paid);
  }
  if (checkIn && checkOut) {
    const a = new Date(checkIn).getTime();
    const b = new Date(checkOut).getTime();
    if (!Number.isNaN(a) && !Number.isNaN(b) && b >= a) {
      return formatWorkHours((b - a) / (1000 * 60 * 60));
    }
  }
  return displayAttendanceHours(spanHours, workHours);
}

export function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function getStatusColor(status: string) {
  const map: Record<string, string> = {
    ACTIVE: "bg-green-100 text-green-800",
    INACTIVE: "bg-gray-100 text-gray-800",
    PENDING: "bg-yellow-100 text-yellow-800",
    APPROVED: "bg-green-100 text-green-800",
    REJECTED: "bg-red-100 text-red-800",
    CANCELLED: "bg-gray-100 text-gray-800",
    OPEN: "bg-blue-100 text-blue-800",
    CLOSED: "bg-gray-100 text-gray-800",
    FILLED: "bg-green-100 text-green-800",
    PAUSED: "bg-yellow-100 text-yellow-800",
    DRAFT: "bg-gray-100 text-gray-800",
    PROCESSED: "bg-blue-100 text-blue-800",
    PAID: "bg-green-100 text-green-800",
    PRESENT: "bg-green-100 text-green-800",
    ABSENT: "bg-red-100 text-red-800",
    LATE: "bg-yellow-100 text-yellow-800",
    INCOMPLETE: "bg-amber-100 text-amber-800",
    HALF_DAY: "bg-orange-100 text-orange-800",
    WORK_FROM_HOME: "bg-blue-100 text-blue-800",
    IN_PROGRESS: "bg-blue-100 text-blue-800",
    RESOLVED: "bg-green-100 text-green-800",
    HIGH: "bg-red-100 text-red-800",
    MEDIUM: "bg-yellow-100 text-yellow-800",
    LOW: "bg-green-100 text-green-800",
    CRITICAL: "bg-red-100 text-red-800 font-bold",
    NEW: "bg-purple-100 text-purple-800",
    SCREENING: "bg-blue-100 text-blue-800",
    INTERVIEW: "bg-indigo-100 text-indigo-800",
    HIRED: "bg-green-100 text-green-800",
    COMPLETED: "bg-green-100 text-green-800",
    ENROLLED: "bg-blue-100 text-blue-800",
    ON_LEAVE: "bg-orange-100 text-orange-800",
    TERMINATED: "bg-red-100 text-red-800",
  };
  return map[status] ?? "bg-gray-100 text-gray-800";
}
