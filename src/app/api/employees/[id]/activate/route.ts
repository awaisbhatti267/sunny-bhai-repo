import { db } from "@/lib/db";
import {
  HR_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { assertEmployeeInTenant, employeeTenantWhere } from "@/lib/tenant";
import { serverError } from "@/lib/validate";
import { revalidateModule } from "@/lib/revalidate";

/** HR / Admin: re-activate a deactivated (or terminated) employee login. */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  if (!(await assertEmployeeInTenant(id, tenant.companyId))) {
    return apiError("Employee not found", 404, "NOT_FOUND");
  }

  try {
    const emp = await db.employee.findFirst({
      where: { id, ...employeeTenantWhere(tenant.companyId) },
      select: { id: true, userId: true, status: true, email: true },
    });
    if (!emp) return apiError("Employee not found", 404, "NOT_FOUND");

    if (emp.status === "ACTIVE") {
      return apiError("Employee is already active", 400, "VALIDATION");
    }

    await db.employee.update({
      where: { id },
      data: { status: "ACTIVE" },
    });
    await db.user.update({
      where: { id: emp.userId },
      data: { isActive: true },
    });

    revalidateModule("employees", [
      "/dashboard/employees",
      `/dashboard/employees/${id}`,
    ]);

    return Response.json({
      success: true,
      status: "ACTIVE",
      email: emp.email,
    });
  } catch (err) {
    return serverError(
      "employees/[id]/activate",
      err,
      "Failed to activate employee"
    );
  }
}
