import { db } from "@/lib/db";
import {
  PAYROLL_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { buildPayrollBulkWhere } from "@/lib/payroll-bulk";
import { parseBody, serverError } from "@/lib/validate";
import { payrollBulkStatusSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...PAYROLL_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, payrollBulkStatusSchema);
    if (!parsed.ok) return parsed.error;

    const { month, year, employeeId } = parsed.data;
    const where = buildPayrollBulkWhere({
      companyId: tenant.companyId,
      month,
      year,
      employeeId,
    });

    const records = await db.payrollRecord.findMany({
      where,
      select: { id: true },
    });

    if (records.length === 0) {
      return apiError("No processed payroll records found for this period", 404, "NOT_FOUND");
    }

    const result = await db.payrollRecord.updateMany({
      where,
      data: {
        status: "PAID",
        paidAt: new Date(),
      },
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("payroll");

    return Response.json({
      success: true,
      updated: result.count,
      month,
      year,
      employeeId: employeeId ?? null,
    });
  } catch (err) {
    return serverError("payroll/bulk", err, "Failed to mark payroll as paid");
  }
}
