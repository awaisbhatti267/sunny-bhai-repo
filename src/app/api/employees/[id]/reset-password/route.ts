import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  HR_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { generateTempPassword } from "@/lib/temp-password";
import { assertEmployeeInTenant, employeeTenantWhere } from "@/lib/tenant";
import { serverError } from "@/lib/validate";

/**
 * HR / Super Admin: issue a new temporary password for an employee login.
 * Plain password returned once — not stored.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;

  try {
    if (!(await assertEmployeeInTenant(id, tenant.companyId))) {
      return apiError("Employee not found", 404, "NOT_FOUND");
    }

    const emp = await db.employee.findFirst({
      where: { id, ...employeeTenantWhere(tenant.companyId) },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        empCode: true,
        userId: true,
        user: { select: { id: true, role: true, email: true } },
      },
    });

    if (!emp?.user) {
      return apiError("Employee login not found", 404, "NOT_FOUND");
    }

    // Only Super Admin may reset another Super Admin
    if (
      emp.user.role === "SUPER_ADMIN" &&
      tenant.role !== "SUPER_ADMIN"
    ) {
      return apiError(
        "Only Super Admin can reset a Super Admin password",
        403,
        "FORBIDDEN"
      );
    }

    // Do not allow wiping your own login this way (use Settings → Change password)
    if (emp.userId === tenant.userId) {
      return apiError(
        "Use Settings → Change password for your own account",
        400,
        "VALIDATION"
      );
    }

    const temporaryPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    await db.user.update({
      where: { id: emp.userId },
      data: {
        password: passwordHash,
        mustChangePassword: true,
      },
    });

    return Response.json({
      success: true,
      email: emp.user.email || emp.email,
      empCode: emp.empCode,
      name: `${emp.firstName} ${emp.lastName}`,
      temporaryPassword,
      note: "Share this password once. It will not be shown again.",
    });
  } catch (err) {
    return serverError(
      "employees/[id]/reset-password",
      err,
      "Failed to reset password"
    );
  }
}
