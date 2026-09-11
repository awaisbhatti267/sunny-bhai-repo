import { db } from "@/lib/db";
import {
  PAYROLL_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { payrollStatusSchema } from "@/lib/validators";
import { markProcessedPayrollPaid } from "@/lib/payroll-actions";
import { revalidateModule } from "@/lib/revalidate";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...PAYROLL_ROLES]);
  if (roleErr) return roleErr;
  if (!tenant.companyId) return apiError("No company", 400, "VALIDATION");

  const { id } = await params;
  try {
    const parsed = await parseBody(req, payrollStatusSchema);
    if (!parsed.ok) return parsed.error;

    const existing = await db.payrollRecord.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
      select: { id: true, status: true, month: true, year: true, employeeId: true },
    });
    if (!existing) return apiError("Payroll record not found", 404, "NOT_FOUND");
    if (existing.status !== "PROCESSED") {
      return apiError(
        "Only PROCESSED records can be marked PAID",
        422,
        "VALIDATION"
      );
    }

    const result = await markProcessedPayrollPaid({
      companyId: tenant.companyId,
      month: existing.month,
      year: existing.year,
      employeeId: existing.employeeId,
    });
    if (!result.ok) return apiError(result.message, 422, "VALIDATION");

    revalidateModule("payroll", [
      `/dashboard/payroll/${id}`,
      `/dashboard/my-payslips/${id}`,
    ]);

    const record = await db.payrollRecord.findFirst({ where: { id } });
    return Response.json({ success: true, record });
  } catch (err) {
    return serverError("payroll/[id]", err, "Failed to update payroll");
  }
}
