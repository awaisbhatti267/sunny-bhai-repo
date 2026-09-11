import { db } from "@/lib/db";
import { employeeTenantWhere } from "@/lib/tenant";
import { computeFinalPayrollForEmployee } from "@/lib/payroll-engine/final-payroll";
import { buildPayrollBulkWhere } from "@/lib/payroll-bulk";
import {
  notifyPayrollPaid,
  payrollPaidEmployeeSelect,
} from "@/lib/user-notifications";
import { revalidateModule } from "@/lib/revalidate";

async function mapPool<T, R>(
  items: T[],
  size: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    const chunk = await Promise.all(items.slice(i, i + size).map(fn));
    out.push(...chunk);
  }
  return out;
}

export type RunPayrollResult = {
  processed: number;
  skippedPaid: number;
  drafted: number;
  totalActive: number;
};

/** Same persistence as POST /api/payroll/run. Never overwrites PAID rows. */
export async function runCompanyPayroll(params: {
  companyId: string;
  month: number;
  year: number;
  defaultAllowances?: number;
}): Promise<RunPayrollResult> {
  const { companyId, month, year, defaultAllowances } = params;
  const employees = await db.employee.findMany({
    where: { status: "ACTIVE", ...employeeTenantWhere(companyId) },
    select: { id: true, basicSalary: true },
  });

  const paidRows = await db.payrollRecord.findMany({
    where: { companyId, month, year, status: "PAID" },
    select: { employeeId: true },
  });
  const paidIds = new Set(paidRows.map((r) => r.employeeId));
  const todo = employees.filter((e) => !paidIds.has(e.id));

  const now = new Date();
  const kinds = await mapPool(todo, 6, async (emp): Promise<"processed" | "draft"> => {
    const result = await computeFinalPayrollForEmployee({
      employeeId: emp.id,
      companyId,
      month,
      year,
      defaultAllowances,
    });

    if (!result) {
      await db.payrollRecord.upsert({
        where: {
          employeeId_month_year: { employeeId: emp.id, month, year },
        },
        create: {
          employeeId: emp.id,
          companyId,
          month,
          year,
          basicSalary: emp.basicSalary,
          allowances: defaultAllowances ?? 0,
          overtime: 0,
          deductions: 0,
          tax: 0,
          netPay: 0,
          status: "DRAFT",
          processedAt: null,
        },
        update: { basicSalary: emp.basicSalary },
      });
      return "draft";
    }

    await db.payrollRecord.upsert({
      where: {
        employeeId_month_year: { employeeId: emp.id, month, year },
      },
      create: {
        employeeId: emp.id,
        companyId,
        month,
        year,
        basicSalary: emp.basicSalary,
        allowances: result.allowances,
        overtime: result.overtimePay,
        deductions: result.deductions,
        tax: result.tax,
        netPay: result.netPay,
        status: "PROCESSED",
        processedAt: now,
        breakdownJson: JSON.stringify(result),
      },
      update: {
        basicSalary: emp.basicSalary,
        allowances: result.allowances,
        overtime: result.overtimePay,
        deductions: result.deductions,
        tax: result.tax,
        netPay: result.netPay,
        status: "PROCESSED",
        processedAt: now,
        breakdownJson: JSON.stringify(result),
      },
    });
    return "processed";
  });

  const processed = kinds.filter((k) => k === "processed").length;
  const drafted = kinds.filter((k) => k === "draft").length;

  revalidateModule("payroll");
  return {
    processed,
    skippedPaid: paidIds.size,
    drafted,
    totalActive: employees.length,
  };
}

export type MarkPaidResult =
  | { ok: true; updated: number }
  | { ok: false; message: string };

/** Same persistence as POST /api/payroll/bulk — PROCESSED → PAID + employee notification. */
export async function markProcessedPayrollPaid(params: {
  companyId: string;
  month: number;
  year: number;
  employeeId?: string | null;
}): Promise<MarkPaidResult> {
  const where = buildPayrollBulkWhere({
    companyId: params.companyId,
    month: params.month,
    year: params.year,
    employeeId: params.employeeId,
  });

  const records = await db.payrollRecord.findMany({
    where,
    select: {
      id: true,
      month: true,
      year: true,
      netPay: true,
      employee: { select: payrollPaidEmployeeSelect },
    },
  });

  if (records.length === 0) {
    return {
      ok: false,
      message: params.employeeId
        ? "No PROCESSED payroll row for that person in this period. Run payroll first."
        : "No PROCESSED payroll records found for this period. Run payroll first.",
    };
  }

  const result = await db.payrollRecord.updateMany({
    where,
    data: { status: "PAID", paidAt: new Date() },
  });

  const company = await db.company.findUnique({
    where: { id: params.companyId },
    select: { currency: true },
  });

  await notifyPayrollPaid({
    companyId: params.companyId,
    currency: company?.currency,
    records,
  });

  revalidateModule("payroll", ["/dashboard/my-payslips"]);
  return { ok: true, updated: result.count };
}
