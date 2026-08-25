import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertJobInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { jobPatchSchema } from "@/lib/validators";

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
    if (!(await assertJobInTenant(id, tenant.companyId))) {
      return apiError("Job not found", 404, "NOT_FOUND");
    }

    const parsed = await parseBody(req, jobPatchSchema);
    if (!parsed.ok) return parsed.error;
    const { status, title, description, deadline, positions } = parsed.data;

    if (
      status &&
      !["OPEN", "CLOSED", "PAUSED", "FILLED"].includes(status)
    ) {
      return apiError("Invalid status", 400, "VALIDATION");
    }

    const job = await db.jobPosting.update({
      where: { id },
      data: {
        status: status || undefined,
        title: title || undefined,
        description: description || undefined,
        deadline: deadline ? new Date(deadline) : undefined,
        positions: positions !== undefined ? Number(positions) : undefined,
      },
    });

    return Response.json({ success: true, job });
  } catch (err) {
    return serverError("recruitment/[id]", err, "Failed");
  }
}
