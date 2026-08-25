import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { companyTenantWhere } from "@/lib/tenant";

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
    const existing = await db.holiday.findFirst({
      where: { id, ...companyTenantWhere(tenant.companyId) },
    });
    if (!existing) return apiError("Holiday not found", 404, "NOT_FOUND");

    await db.holiday.delete({ where: { id } });
    return Response.json({ success: true });
  } catch {
    return apiError("Failed to delete holiday", 500);
  }
}
