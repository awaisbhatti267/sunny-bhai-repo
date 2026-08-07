import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { departmentCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, departmentCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { name, code, description } = parsed.data;

    const dept = await db.department.create({
      data: {
        name,
        code,
        description: description || null,
        companyId: tenant.companyId,
      },
    });
    return Response.json({ success: true, dept });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message.includes("Unique")
        ? "Department code already exists"
        : "Failed";
    return serverError("settings/departments", err, msg);
  }
}
