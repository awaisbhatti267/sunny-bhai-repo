import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { companyTenantWhere } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { departmentCreateSchema } from "@/lib/validators";
import { createCompanyDepartment } from "@/lib/org-setup-actions";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const departments = await db.department.findMany({
      where: companyTenantWhere(tenant.companyId),
      orderBy: { name: "asc" },
      take: 200,
    });
    return Response.json({ success: true, departments });
  } catch (err) {
    return serverError("settings/departments/GET", err, "Failed to list departments");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, departmentCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { name, code, description } = parsed.data;

    const result = await createCompanyDepartment({
      companyId: tenant.companyId,
      name,
      code,
      description: description || null,
    });
    if (!result.ok) {
      return apiError(
        result.message,
        400,
        result.message.includes("already exists") ? "CONFLICT" : "VALIDATION"
      );
    }
    return Response.json({ success: true, dept: result.dept });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message.includes("Unique")
        ? "Department code already exists"
        : "Failed";
    return serverError("settings/departments", err, msg);
  }
}
