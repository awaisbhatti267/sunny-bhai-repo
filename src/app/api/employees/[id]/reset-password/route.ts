import {
  HR_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { resetCompanyEmployeePassword } from "@/lib/employee-actions";
import { serverError } from "@/lib/validate";

/**
 * HR / Super Admin: issue a new temporary password for an employee login.
 * Plain password returned once — not stored.
 */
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
    const saved = await resetCompanyEmployeePassword({
      companyId: tenant.companyId,
      actorUserId: tenant.userId,
      actorRole: tenant.role,
      employeeId: id,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }
    return Response.json({
      success: true,
      email: saved.email,
      empCode: saved.empCode,
      name: saved.name,
      temporaryPassword: saved.temporaryPassword,
      note: saved.note,
    });
  } catch (err) {
    return serverError(
      "employees/[id]/reset-password",
      err,
      "Failed to reset password"
    );
  }
}
