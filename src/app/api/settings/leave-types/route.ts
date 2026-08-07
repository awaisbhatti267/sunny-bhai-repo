import { db } from "@/lib/db";
import { HR_ROLES, requireRoles, requireTenant } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { leaveTypeCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, leaveTypeCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { name, description, daysAllowed, isPaid } = parsed.data;

    const lt = await db.leaveType.create({
      data: {
        name,
        code: name.toUpperCase().replace(/\s+/g, "_").slice(0, 6),
        description: description || null,
        allowedDays: daysAllowed || 15,
        isPaid: isPaid ?? true,
        companyId: tenant.companyId,
      },
    });
    return Response.json({ success: true, lt });
  } catch (err) {
    return serverError("settings/leave-types", err, "Failed to create leave type");
  }
}
