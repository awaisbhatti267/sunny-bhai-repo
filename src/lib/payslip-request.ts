export const PAYSLIP_REQUEST_REASONS = [
  { value: "BANK_LOAN", label: "Bank loan / financing" },
  { value: "VISA_EMBASSY", label: "Visa / embassy / travel" },
  { value: "TAX", label: "Tax / government filing" },
  { value: "EMPLOYER_VERIFY", label: "New employer / background check" },
  { value: "OTHER", label: "Other (explain clearly)" },
] as const;

export type PayslipRequestReason =
  (typeof PAYSLIP_REQUEST_REASONS)[number]["value"];
