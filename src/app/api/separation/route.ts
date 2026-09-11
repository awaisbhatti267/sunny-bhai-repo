import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { createExitRecord } from "@/lib/talent-actions";
import { parseBody, serverError } from "@/lib/validate";
import { separationCreateSchema } from "@/lib/validators";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const records = await db.exitRecord.findMany({
      where: viaEmployee(tenant.companyId),
      include: {
        employee: {
          select: {
            id: true,
            empCode: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return Response.json({ success: true, records });
  } catch (err) {
    return serverError("separation/GET", err, "Failed to list separations");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, separationCreateSchema);
    if (!parsed.ok) return parsed.error;
    if (!tenant.companyId) {
      return apiError("No company on this account", 403, "FORBIDDEN");
    }
    const saved = await createExitRecord({
      companyId: tenant.companyId,
      ...parsed.data,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }
    return Response.json({ success: true, record: saved.record });
  } catch (err) {
    return serverError("separation", err, "Failed");
  }
}
