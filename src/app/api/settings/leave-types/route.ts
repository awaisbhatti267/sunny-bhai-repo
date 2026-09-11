import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { companyTenantWhere } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { leaveTypeCreateSchema } from "@/lib/validators";
import { createCompanyLeaveType } from "@/lib/org-setup-actions";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const leaveTypes = await db.leaveType.findMany({
      where: companyTenantWhere(tenant.companyId),
      orderBy: { name: "asc" },
      take: 200,
    });
    return Response.json({ success: true, leaveTypes });
  } catch (err) {
    return serverError("settings/leave-types/GET", err, "Failed to list leave types");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, leaveTypeCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { name, description, daysAllowed, isPaid } = parsed.data;

    const result = await createCompanyLeaveType({
      companyId: tenant.companyId,
      name,
      description: description || null,
      daysAllowed,
      isPaid: isPaid ?? true,
    });
    if (!result.ok) {
      return apiError(
        result.message,
        400,
        result.message.includes("already exists") ? "CONFLICT" : "VALIDATION"
      );
    }
    return Response.json({ success: true, lt: result.lt });
  } catch (err) {
    return serverError("settings/leave-types", err, "Failed to create leave type");
  }
}
