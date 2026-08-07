import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { companyTenantWhere } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { manpowerPatchSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    const existing = await db.manpowerPlan.findFirst({
      where: { id, ...companyTenantWhere(tenant.companyId) },
    });
    if (!existing) return apiError("Plan not found", 404, "NOT_FOUND");

    const parsed = await parseBody(req, manpowerPatchSchema);
    if (!parsed.ok) return parsed.error;
    const body = parsed.data;

    const plan = await db.manpowerPlan.update({
      where: { id },
      data: {
        plannedHeadcount:
          body.plannedHeadcount !== undefined
            ? Number(body.plannedHeadcount)
            : undefined,
        notes: body.notes !== undefined ? body.notes || null : undefined,
        status: body.status ?? undefined,
        year: body.year !== undefined ? Number(body.year) : undefined,
      },
      include: {
        department: { select: { id: true, name: true } },
        position: { select: { id: true, title: true } },
      },
    });
    return Response.json({ success: true, plan });
  } catch (err) {
    return serverError("manpower/[id]", err, "Failed to update plan");
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    const existing = await db.manpowerPlan.findFirst({
      where: { id, ...companyTenantWhere(tenant.companyId) },
    });
    if (!existing) return apiError("Plan not found", 404, "NOT_FOUND");

    await db.manpowerPlan.delete({ where: { id } });
    return Response.json({ success: true });
  } catch (err) {
    return serverError("manpower/[id]/delete", err, "Failed to delete plan");
  }
}
