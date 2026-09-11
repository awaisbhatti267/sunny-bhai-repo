import {
  HR_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { activateCompanyEmployee } from "@/lib/employee-actions";
import { serverError } from "@/lib/validate";

/** HR / Admin: re-activate a deactivated (or terminated) employee login. */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  if (!tenant.companyId) {
    return apiError("No company on this account", 403, "FORBIDDEN");
  }

  try {
    const saved = await activateCompanyEmployee({
      companyId: tenant.companyId,
      employeeId: id,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }
    return Response.json({
      success: true,
      status: saved.status,
      email: saved.email,
    });
  } catch (err) {
    return serverError(
      "employees/[id]/activate",
      err,
      "Failed to activate employee"
    );
  }
}
