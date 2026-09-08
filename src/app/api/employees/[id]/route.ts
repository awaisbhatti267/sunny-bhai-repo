import { db } from "@/lib/db";
import {
  APPROVER_ROLES,
  HR_ROLES,
  apiError,
  requireRoles,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import {
  assertDeptInTenant,
  assertEmployeeInTenant,
  assertPositionInTenant,
  employeeTenantWhere,
} from "@/lib/tenant";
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
  if (!(await assertEmployeeInTenant(id, tenant.companyId))) {
    return apiError("Employee not found", 404, "NOT_FOUND");
  }

  try {
    const parsed = await parseBody(req, employeeUpdateSchema);
    if (!parsed.ok) return parsed.error;
    const body = parsed.data;
    const {
      firstName,
      lastName,
      phone,
      dateOfBirth,
      gender,
      nationalId,
      departmentId,
      positionId,
      joiningDate,
      confirmationDate,
      employmentType,
      workLocation,
      biometricPin,
      status,
      basicSalary,
      managerId,
      address,
      city,
      country,
      bankName,
      bankAccount,
      systemRole,
      avatar,
      cnicFront,
      cnicBack,
    } = body;

    if (departmentId && !(await assertDeptInTenant(departmentId, tenant.companyId))) {
      return apiError("Department not in your company", 403, "FORBIDDEN");
    }
    if (positionId && !(await assertPositionInTenant(positionId, tenant.companyId))) {
      return apiError("Position not in your company", 403, "FORBIDDEN");
    }
    if (managerId && !(await assertEmployeeInTenant(managerId, tenant.companyId))) {
      return apiError("Manager not in your company", 403, "FORBIDDEN");
    }

    if (systemRole === "SUPER_ADMIN" && tenant.role !== "SUPER_ADMIN") {
      return apiError("Only Super Admin can assign Super Admin role", 403, "FORBIDDEN");
    }

    const employee = await db.employee.update({
      where: { id },
      data: {
        firstName,
        lastName,
        phone: phone !== undefined ? phone || null : undefined,
        dateOfBirth:
          dateOfBirth !== undefined
            ? dateOfBirth
              ? new Date(dateOfBirth)
              : null
            : undefined,
        gender: gender !== undefined ? gender || null : undefined,
        nationalId: nationalId !== undefined ? nationalId || null : undefined,
        departmentId,
        positionId,
        joiningDate: joiningDate ? new Date(joiningDate) : undefined,
        confirmationDate:
          confirmationDate !== undefined
            ? confirmationDate
              ? new Date(confirmationDate)
              : null
            : undefined,
        employmentType: employmentType ?? undefined,
        workLocation: workLocation ?? undefined,
        biometricPin:
          biometricPin !== undefined ? biometricPin?.trim() || null : undefined,
        status: status ?? undefined,
        basicSalary: basicSalary !== undefined ? basicSalary : undefined,
        managerId: managerId !== undefined ? managerId || null : undefined,
        address: address !== undefined ? address || null : undefined,
        city: city !== undefined ? city || null : undefined,
        country: country !== undefined ? country || null : undefined,
        bankName: bankName !== undefined ? bankName || null : undefined,
        bankAccount: bankAccount !== undefined ? bankAccount || null : undefined,
        avatar: avatar !== undefined ? avatar || null : undefined,
        cnicFront: cnicFront !== undefined ? cnicFront || null : undefined,
        cnicBack: cnicBack !== undefined ? cnicBack || null : undefined,
      },
    });

    const userPatch: { name?: string; role?: string; avatar?: string | null } =
      {};
    if (firstName !== undefined || lastName !== undefined) {
      userPatch.name = `${firstName ?? employee.firstName} ${lastName ?? employee.lastName}`;
    }
    if (systemRole) {
      userPatch.role = systemRole;
    }
    if (avatar !== undefined) {
      userPatch.avatar = avatar || null;
    }
    if (Object.keys(userPatch).length > 0) {
      await db.user.update({
        where: { id: employee.userId },
        data: userPatch,
      });
    }

    // Payroll UI reads PayrollRecord snapshots. Reconcile any open row that
    // still has an old basicSalary (even if Employee was already updated earlier).
    if (basicSalary !== undefined) {
      const { syncOpenPayrollForEmployee } = await import(
        "@/lib/payroll-engine/sync-open-payroll"
      );
      const synced = await syncOpenPayrollForEmployee({
        employeeId: id,
        companyId: tenant.companyId,
        basicSalary: employee.basicSalary,
      });
      if (synced > 0) {
        const { revalidateModule } = await import("@/lib/revalidate");
        revalidateModule("payroll");
        revalidateModule("employees");
      }
    }

    return Response.json({ success: true, employee });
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
  if (!(await assertEmployeeInTenant(id, tenant.companyId))) {
    return apiError("Employee not found", 404, "NOT_FOUND");
  }

  try {
    const emp = await db.employee.update({
      where: { id },
      data: { status: "INACTIVE" },
    });
    await db.user.update({
      where: { id: emp.userId },
      data: { isActive: false },
    });
    return Response.json({ success: true });
  } catch (err) {
    return serverError("employees/[id]/delete", err, "Failed");
  }
}
