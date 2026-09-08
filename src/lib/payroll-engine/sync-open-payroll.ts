import { db } from "@/lib/db";
import { computeFinalPayrollForEmployee } from "./final-payroll";

/**
 * Recompute DRAFT/PROCESSED payroll rows when they still hold an old
 * basicSalary snapshot vs the live Employee.basicSalary.
 * PAID rows are left unchanged.
 *
 * Always writes basicSalary first (even if full recompute fails) so the
 * payroll list never stays at Rs 0 after an employee salary update.
 */
export async function syncOpenPayrollForEmployee(params: {
  employeeId: string;
  companyId: string;
  basicSalary: number;
  /** Limit to one period (e.g. payroll page view). Omit = all open periods. */
  month?: number;
  year?: number;
}): Promise<number> {
  const { employeeId, companyId, basicSalary, month, year } = params;
  const salary = Number(basicSalary);
  if (!Number.isFinite(salary) || salary < 0) return 0;

  const periodFilter =
    month != null && year != null ? { month, year } : {};

  const openRecords = await db.payrollRecord.findMany({
    where: {
      employeeId,
      status: { in: ["DRAFT", "PROCESSED"] },
      ...periodFilter,
    },
    select: {
      id: true,
      month: true,
      year: true,
      allowances: true,
      status: true,
      basicSalary: true,
    },
  });

  const mismatched = openRecords.filter(
    (r) => Number(r.basicSalary) !== salary
  );
  if (mismatched.length === 0) return 0;

  const now = new Date();
  let updated = 0;

  for (const record of mismatched) {
    // Always sync contractual salary onto the open payroll snapshot
    await db.payrollRecord.update({
      where: { id: record.id },
      data: { basicSalary: salary },
    });
    updated += 1;

    const result = await computeFinalPayrollForEmployee({
      employeeId,
      companyId,
      month: record.month,
      year: record.year,
      defaultAllowances: record.allowances,
    });
    if (!result) continue;

    await db.payrollRecord.update({
      where: { id: record.id },
      data: {
        basicSalary: salary,
        allowances: result.allowances,
        overtime: result.overtimePay,
        deductions: result.deductions,
        tax: result.tax,
        netPay: result.netPay,
        status: record.status === "DRAFT" ? "PROCESSED" : record.status,
        processedAt: now,
        breakdownJson: JSON.stringify(result),
      },
    });
  }

  return updated;
}

/** Heal mismatched open payroll rows for a company (optionally one period). */
export async function syncOpenPayrollMismatches(params: {
  companyId: string;
  month?: number;
  year?: number;
  employeeId?: string;
}): Promise<number> {
  const { companyId, month, year, employeeId } = params;

  const records = await db.payrollRecord.findMany({
    where: {
      status: { in: ["DRAFT", "PROCESSED"] },
      OR: [
        { companyId },
        { employee: { companyId } },
        { employee: { user: { companyId } } },
      ],
      ...(month != null && year != null ? { month, year } : {}),
      ...(employeeId ? { employeeId } : {}),
    },
    select: {
      employeeId: true,
      basicSalary: true,
      employee: { select: { basicSalary: true } },
    },
  });

  const byEmployee = new Map<string, number>();
  for (const r of records) {
    const live = Number(r.employee.basicSalary);
    if (Number(r.basicSalary) !== live) {
      byEmployee.set(r.employeeId, live);
    }
  }

  let total = 0;
  for (const [empId, salary] of byEmployee) {
    total += await syncOpenPayrollForEmployee({
      employeeId: empId,
      companyId,
      basicSalary: salary,
      month,
      year,
    });
  }
  return total;
}
