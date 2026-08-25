import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { hrTemplateUpdateSchema } from "@/lib/validators";
import { revalidateModule } from "@/lib/revalidate";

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
    const parsed = await parseBody(req, hrTemplateUpdateSchema);
    if (!parsed.ok) return parsed.error;

    const existing = await db.letterTemplate.findFirst({
      where: { id, companyId: tenant.companyId, isBuiltIn: false },
      select: { id: true },
    });
    if (!existing) {
      return apiError("Template not found or cannot edit", 404, "NOT_FOUND");
    }

    const { name, type, subject, content, variables } = parsed.data;
    const template = await db.letterTemplate.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(type !== undefined ? { type } : {}),
        ...(subject !== undefined ? { subject: subject || "" } : {}),
        ...(content !== undefined ? { content } : {}),
        ...(variables !== undefined ? { variables: variables || null } : {}),
      },
    });
    revalidateModule("hr-letters", ["/dashboard/settings/letters"]);
    return Response.json({ success: true, template });
  } catch (err) {
    return serverError("hr-letters/templates", err, "Failed to update template");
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
    const result = await db.letterTemplate.deleteMany({
      where: { id, companyId: tenant.companyId, isBuiltIn: false },
    });
    if (result.count === 0) {
      return apiError("Template not found or cannot delete", 404, "NOT_FOUND");
    }
    revalidateModule("hr-letters", ["/dashboard/settings/letters"]);
    return Response.json({ success: true });
  } catch {
    return apiError("Failed", 500);
  }
}
