import {
  PAYROLL_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { payrollBulkStatusSchema } from "@/lib/validators";
import { markProcessedPayrollPaid } from "@/lib/payroll-actions";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...PAYROLL_ROLES]);
  if (roleErr) return roleErr;
  if (!tenant.companyId) return apiError("No company", 400, "VALIDATION");

  try {
    const parsed = await parseBody(req, payrollBulkStatusSchema);
    if (!parsed.ok) return parsed.error;

    const { month, year, employeeId } = parsed.data;
    const result = await markProcessedPayrollPaid({
      companyId: tenant.companyId,
      month,
      year,
      employeeId,
    });
    if (!result.ok) {
      return apiError(result.message, 404, "NOT_FOUND");
    }

    return Response.json({
      success: true,
      updated: result.updated,
      month,
      year,
      employeeId: employeeId ?? null,
    });
  } catch (err) {
    return serverError("payroll/bulk", err, "Failed to mark payroll as paid");
  }
}
