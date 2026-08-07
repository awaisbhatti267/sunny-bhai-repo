import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";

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
    const result = await db.letterTemplate.deleteMany({
      where: { id, companyId: tenant.companyId, isBuiltIn: false },
    });
    if (result.count === 0) {
      return apiError("Template not found or cannot delete", 404, "NOT_FOUND");
    }
    return Response.json({ success: true });
  } catch {
    return apiError("Failed", 500);
  }
}
