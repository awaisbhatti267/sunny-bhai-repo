import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { suggestSeparationSettlement } from "@/lib/talent-actions";
import { parseBody, serverError } from "@/lib/validate";
import { separationSuggestSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, separationSuggestSchema);
    if (!parsed.ok) return parsed.error;
    if (!tenant.companyId) {
      return apiError("No company on this account", 403, "FORBIDDEN");
    }
    const saved = await suggestSeparationSettlement({
      companyId: tenant.companyId,
      employeeId: parsed.data.employeeId,
      noticePeriod: parsed.data.noticePeriod,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }
    return Response.json({
      success: true,
      settlementAmount: saved.settlementAmount,
      unusedPaidLeaveDays: saved.unusedPaidLeaveDays,
      basicSalary: saved.basicSalary,
    });
  } catch (err) {
    return serverError("separation/suggest", err, "Failed to suggest settlement");
  }
}
