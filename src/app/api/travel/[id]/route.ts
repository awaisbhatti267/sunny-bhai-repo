import { db } from "@/lib/db";
import { APPROVER_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { travelStatusSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    const parsed = await parseBody(req, travelStatusSchema);
    if (!parsed.ok) return parsed.error;
    const { status } = parsed.data;

    const existing = await db.travelRequest.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return apiError("Travel request not found", 404, "NOT_FOUND");

    const record = await db.travelRequest.update({
      where: { id },
      data: {
        status,
        approvedById: tenant.userId,
        approvedAt: new Date(),
      },
    });
    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("travel");
    return Response.json({ success: true, record });
  } catch (err) {
    return serverError("travel/[id]", err, "Failed");
  }
}
