import { db } from "@/lib/db";
import {
  PAYROLL_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { employeeTenantWhere } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { payrollRunSchema } from "@/lib/validators";
import { computeFinalPayrollForEmployee } from "@/lib/payroll-engine/final-payroll";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...PAYROLL_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, payrollRunSchema);
    if (!parsed.ok) return parsed.error;
    const { month, year, allowances: defaultAllowances } = parsed.data;

    const employees = await db.employee.findMany({
      where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
      select: { id: true, basicSalary: true },
    });

    const now = new Date();

    for (const emp of employees) {
      const result = await computeFinalPayrollForEmployee({
        employeeId: emp.id,
        companyId: tenant.companyId,
        month,
        year,
        defaultAllowances,
      });

      if (!result) continue;

      await db.payrollRecord.upsert({
        where: {
          employeeId_month_year: {
            employeeId: emp.id,
            month,
            year,
          },
        },
        create: {
          employeeId: emp.id,
          companyId: tenant.companyId,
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
    }

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("payroll");

    return Response.json({
      success: true,
      processed: employees.length,
      skipped: 0,
      companyId: tenant.companyId,
    });
  } catch (err) {
    return serverError("payroll/run", err, "Failed to run payroll");
  }
}
