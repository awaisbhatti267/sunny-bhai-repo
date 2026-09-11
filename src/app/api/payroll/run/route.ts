import { db } from "@/lib/db";
import {
  PAYROLL_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { payrollRunSchema } from "@/lib/validators";
import { runCompanyPayroll } from "@/lib/payroll-actions";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...PAYROLL_ROLES]);
  if (roleErr) return roleErr;
  if (!tenant.companyId) return apiError("No company", 400, "VALIDATION");

  try {
    const parsed = await parseBody(req, payrollRunSchema);
    if (!parsed.ok) return parsed.error;
    const { month, year, allowances: defaultAllowances } = parsed.data;

    const result = await runCompanyPayroll({
      companyId: tenant.companyId,
      month,
      year,
      defaultAllowances,
    });

    return Response.json({
      success: true,
      processed: result.processed,
      skipped: result.skippedPaid,
      drafted: result.drafted,
      companyId: tenant.companyId,
    });
  } catch (err) {
    return serverError("payroll/run", err, "Failed to run payroll");
  }
}
