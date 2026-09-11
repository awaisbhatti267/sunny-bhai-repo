import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  HR_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { hasAnyRole } from "@/lib/rbac";
import { employeeTenantWhere } from "@/lib/tenant";
import { createCompanyEmployee } from "@/lib/employee-actions";
import { parseBody, serverError } from "@/lib/validate";
import { employeeCreateSchema } from "@/lib/validators";

/** Authenticated HR list (same tenant scope as dashboard). */
export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  try {
    const canSeeInactive = hasAnyRole(tenant.role, HR_ROLES);
    const employees = await db.employee.findMany({
      where: {
        ...employeeTenantWhere(tenant.companyId),
        ...(canSeeInactive
          ? {}
          : { status: { notIn: ["INACTIVE", "TERMINATED"] } }),
      },
      select: {
        id: true,
        empCode: true,
        firstName: true,
        lastName: true,
        email: true,
        status: true,
        departmentId: true,
        positionId: true,
        joiningDate: true,
        department: { select: { name: true } },
        position: { select: { title: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 200,
    });
    // Active / on-leave first, inactive last
    employees.sort((a, b) => {
      const rank = (s: string) =>
        s === "INACTIVE" || s === "TERMINATED" ? 1 : 0;
      return rank(a.status) - rank(b.status);
    });
    return Response.json({ success: true, employees });
  } catch (err) {
    return serverError("employees/GET", err, "Failed to list employees");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, employeeCreateSchema);
    if (!parsed.ok) return parsed.error;
    if (!tenant.companyId) {
      return apiError("No company on this account", 403, "FORBIDDEN");
    }
    const saved = await createCompanyEmployee({
      companyId: tenant.companyId,
      ...parsed.data,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }

    return NextResponse.json({
      success: true,
      employee: saved.employee,
      temporaryPassword: saved.temporaryPassword,
      loginHint: saved.loginHint,
    });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message.includes("Unique constraint")
        ? "Email already exists in the system"
        : "Failed to create employee";
    return serverError("employees", err, msg);
  }
}
