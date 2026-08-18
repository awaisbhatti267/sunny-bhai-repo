import { db } from "@/lib/db";
import {
  PAYROLL_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { employeeTenantWhere } from "@/lib/tenant";
import { calcHourlyRate, calcTax, calendarDays } from "@/lib/hr-rules";
import { parseBody, serverError } from "@/lib/validate";
import { payrollRunSchema } from "@/lib/validators";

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

    const existing = await db.payrollRecord.findMany({
      where: {
        month,
        year,
        employeeId: { in: employees.map((e) => e.id) },
      },
      select: { employeeId: true },
    });
    const already = new Set(existing.map((e) => e.employeeId));
    const pending = employees.filter((e) => !already.has(e.id));
    if (pending.length === 0) {
      return Response.json({
        success: true,
        processed: 0,
        skipped: already.size,
        companyId: tenant.companyId,
      });
    }

    const ids = pending.map((e) => e.id);
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0, 23, 59, 59);

    // Batch OT + unpaid leave (few queries instead of 2N)
    const [otGroups, unpaidLeaves] = await Promise.all([
      db.attendance.groupBy({
        by: ["employeeId"],
        where: {
          employeeId: { in: ids },
          date: { gte: monthStart, lte: monthEnd },
        },
        _sum: { overtime: true },
      }),
      db.leaveRequest.findMany({
        where: {
          employeeId: { in: ids },
          status: "APPROVED",
          fromDate: { lte: monthEnd },
          toDate: { gte: monthStart },
          leaveType: { isPaid: false },
        },
        select: { employeeId: true, fromDate: true, toDate: true },
      }),
    ]);

    const otByEmp = new Map(
      otGroups.map((g) => [g.employeeId, g._sum.overtime ?? 0])
    );
    const unpaidByEmp = new Map<string, number>();
    for (const leave of unpaidLeaves) {
      const from = leave.fromDate < monthStart ? monthStart : leave.fromDate;
      const to = leave.toDate > monthEnd ? monthEnd : leave.toDate;
      const days = calendarDays(from, to);
      unpaidByEmp.set(
        leave.employeeId,
        (unpaidByEmp.get(leave.employeeId) || 0) + days
      );
    }

    const now = new Date();
    const data = pending.map((emp) => {
      const otHours = otByEmp.get(emp.id) || 0;
      const unpaidDays = unpaidByEmp.get(emp.id) || 0;
      const hourly = calcHourlyRate(emp.basicSalary);
      const overtimePay = Math.round(otHours * hourly);
      const dailyRate = emp.basicSalary / 30;
      const deductions = Math.round(unpaidDays * dailyRate);
      const allowances = defaultAllowances;
      const taxable = emp.basicSalary + allowances + overtimePay - deductions;
      const tax = calcTax(Math.max(0, taxable));
      const netPay = Math.round(taxable - tax);
      return {
        employeeId: emp.id,
        companyId: tenant.companyId,
        month,
        year,
        basicSalary: emp.basicSalary,
        allowances,
        overtime: overtimePay,
        deductions,
        tax,
        netPay,
        status: "PROCESSED",
        processedAt: now,
      };
    });

    if (data.length > 0) {
      await db.payrollRecord.createMany({ data });
    }

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("payroll");

    return Response.json({
      success: true,
      processed: data.length,
      skipped: already.size,
      companyId: tenant.companyId,
    });
  } catch (err) {
    return serverError("payroll/run", err, "Failed to run payroll");
  }
}
