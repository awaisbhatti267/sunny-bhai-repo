export type WorkScheduleDTO = {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  workingDays: number[];
  isNightShift: boolean;
};

export type OvertimeSettingsDTO = {
  method: "FIXED_HOURLY" | "SALARY_BASED" | "MULTIPLIER";
  fixedHourlyRate: number;
  salaryMultiplier: number;
  weekdayRate: number | null;
  weekendRate: number | null;
  holidayRate: number | null;
  minOtMinutes: number;
  roundingMinutes: number;
  requiresApproval: boolean;
  autoApproveUnderMinutes: number;
};

export type TaxBracket = { limit: number; rate: number };

export type TaxSettingsDTO = {
  taxYear: number;
  method: "PROGRESSIVE" | "FLAT" | "FIXED";
  flatRate: number | null;
  fixedMonthlyTax: number | null;
  taxFreeThreshold: number;
  brackets: TaxBracket[];
};

export type DayMinutesResult = {
  spanMinutes: number;
  payableMinutes: number;
  regularMinutes: number;
  otMinutes: number;
};

export type LiveEarningsResult = {
  isEstimate: true;
  periodLabel: string;
  month: number;
  year: number;
  monthlySalary: number;
  currency: string;
  schedule: WorkScheduleDTO;
  /** Today's attendance */
  todayCheckIn: string | null;
  todayCheckOut: string | null;
  todayWorkedLabel: string;
  todayExpectedLabel: string;
  todayRegularMinutes: number;
  todayOtMinutes: number;
  todayBasicEarned: number;
  todayOtEarned: number;
  /** Month to date */
  mtdRegularMinutes: number;
  mtdOtMinutesApproved: number;
  mtdBasicEarned: number;
  mtdOtEarned: number;
  mtdAllowances: number;
  mtdDeductions: number;
  estimatedTaxable: number;
  estimatedTax: number;
  estimatedGross: number;
  estimatedNet: number;
  expectedMonthMinutes: number;
  minuteRate: number;
  payrollProcessed: boolean;
  finalNetPay: number | null;
  flags: string[];
};

export type FinalPayrollLine = {
  basicEarned: number;
  allowances: number;
  overtimePay: number;
  otherEarnings: number;
  deductions: number;
  tax: number;
  netPay: number;
  breakdown: Record<string, number>;
};
