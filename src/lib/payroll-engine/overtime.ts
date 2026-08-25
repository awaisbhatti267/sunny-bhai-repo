import type { OvertimeSettingsDTO } from "./types";
import { minuteRateFromSalary } from "./schedule";

export function roundOtMinutes(
  minutes: number,
  roundingMinutes: number
): number {
  if (roundingMinutes <= 1) return Math.round(minutes);
  return Math.round(minutes / roundingMinutes) * roundingMinutes;
}

export function resolveOtHourlyRate(
  settings: OvertimeSettingsDTO,
  basicSalary: number,
  expectedMonthMinutes: number,
  dayType: "WEEKDAY" | "WEEKEND" | "HOLIDAY" = "WEEKDAY"
): number {
  if (dayType === "HOLIDAY" && settings.holidayRate != null) {
    return settings.holidayRate;
  }
  if (dayType === "WEEKEND" && settings.weekendRate != null) {
    return settings.weekendRate;
  }
  if (dayType === "WEEKDAY" && settings.weekdayRate != null) {
    return settings.weekdayRate;
  }

  if (settings.method === "FIXED_HOURLY") {
    return settings.fixedHourlyRate;
  }

  const minuteRate = minuteRateFromSalary(basicSalary, expectedMonthMinutes);
  const hourlyFromSalary = minuteRate * 60;

  if (settings.method === "MULTIPLIER") {
    return hourlyFromSalary * settings.salaryMultiplier;
  }

  // SALARY_BASED
  return hourlyFromSalary;
}

export function computeOtAmount(
  otMinutes: number,
  hourlyRate: number
): number {
  return (otMinutes / 60) * hourlyRate;
}

export function initialOtStatus(
  settings: OvertimeSettingsDTO,
  otMinutes: number
): "APPROVED" | "PENDING" {
  if (otMinutes < settings.minOtMinutes) return "PENDING";
  if (
    !settings.requiresApproval ||
    otMinutes <= settings.autoApproveUnderMinutes
  ) {
    return "APPROVED";
  }
  return "PENDING";
}
