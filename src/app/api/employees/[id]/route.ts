import { db } from "@/lib/db";
import {
  APPROVER_ROLES,
  HR_ROLES,
  apiError,
  requireRoles,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { employeeTenantWhere } from "@/lib/tenant";
import {
  deactivateCompanyEmployee,
  updateCompanyEmployee,
} from "@/lib/employee-actions";
import { parseBody, serverError } from "@/lib/validate";
import { employeeUpdateSchema } from "@/lib/validators";

/** Lean employee detail — self or privileged roles only (blocks coworker PII). */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { id } = await params;
  const selfErr = await requireSelfOrRoles(tenant, id, [
    ...HR_ROLES,
    ...APPROVER_ROLES,
    "RECRUITER",
    "FINANCE",
  ]);
  if (selfErr) return selfErr;

  const employee = await db.employee.findFirst({
    where: { id, ...employeeTenantWhere(tenant.companyId) },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      empCode: true,
      email: true,
      phone: true,
      basicSalary: true,
      joiningDate: true,
      nationalId: true,
      bankName: true,
      bankAccount: true,
      address: true,
      city: true,
      employmentType: true,
      confirmationDate: true,
      department: { select: { name: true } },
      position: { select: { title: true } },
    },
  });
  if (!employee) return apiError("Employee not found", 404, "NOT_FOUND");
  return Response.json({ success: true, employee });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;

  try {
    const parsed = await parseBody(req, employeeUpdateSchema);
    if (!parsed.ok) return parsed.error;
    if (!tenant.companyId) {
      return apiError("No company on this account", 403, "FORBIDDEN");
    }
    const saved = await updateCompanyEmployee({
      companyId: tenant.companyId,
      actorRole: tenant.role,
      employeeId: id,
      patch: parsed.data,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }
    return Response.json({ success: true, employee: saved.employee });
  } catch (err) {
    return serverError("employees/[id]", err, "Failed to update employee");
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
  if (!tenant.companyId) {
    return apiError("No company on this account", 403, "FORBIDDEN");
  }

  try {
    const saved = await deactivateCompanyEmployee({
      companyId: tenant.companyId,
      employeeId: id,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }
    return Response.json({ success: true });
  } catch (err) {
    return serverError("employees/[id]/delete", err, "Failed");
  }
}
