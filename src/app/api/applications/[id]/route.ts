import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { patchApplicationStatus } from "@/lib/talent-actions";
import { parseBody, serverError } from "@/lib/validate";
import { applicationPatchSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    const parsed = await parseBody(req, applicationPatchSchema);
    if (!parsed.ok) return parsed.error;
    if (!tenant.companyId) {
      return apiError("No company on this account", 403, "FORBIDDEN");
    }
    const saved = await patchApplicationStatus({
      companyId: tenant.companyId,
      applicationId: id,
      status: parsed.data.status,
      notes: parsed.data.notes,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }
    return Response.json({
      success: true,
      app: saved.app,
      hiredEmployee: saved.hiredEmployee,
      ...(saved.temporaryPassword
        ? {
            temporaryPassword: saved.temporaryPassword,
            loginHint: saved.loginHint,
          }
        : {}),
    });
  } catch (err) {
    return serverError("applications/[id]", err, "Failed");
  }
}
