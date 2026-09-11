import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  assertDeptInTenant,
  assertEmployeeInTenant,
  assertPositionInTenant,
  employeeTenantWhere,
} from "@/lib/tenant";
import { nextEmpCode } from "@/lib/hr-rules";
import { DEFAULT_ONBOARDING_STEPS } from "@/lib/onboarding";
import { generateTempPassword } from "@/lib/temp-password";
import { revalidateModule } from "@/lib/revalidate";

export type CreateEmployeeInput = {
  companyId: string;
  firstName: string;
  lastName: string;
  email: string;
  departmentId: string;
  positionId: string;
  joiningDate: string | Date;
  employmentType?: string | null;
  workLocation?: string | null;
  biometricPin?: string | null;
  basicSalary?: number | null;
  managerId?: string | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  nationalId?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  avatar?: string | null;
  cnicFront?: string | null;
  cnicBack?: string | null;
  emergencyName?: string | null;
  emergencyRelation?: string | null;
  emergencyPhone?: string | null;
};

/** Same create as POST /api/employees (login + onboarding checklist). */
export async function createCompanyEmployee(input: CreateEmployeeInput) {
  const email = input.email.trim().toLowerCase();
  if (!(await assertDeptInTenant(input.departmentId, input.companyId))) {
    return {
      ok: false as const,
      message: "Department not in your company",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  if (!(await assertPositionInTenant(input.positionId, input.companyId))) {
    return {
      ok: false as const,
      message: "Position not in your company",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  if (
    input.managerId &&
    !(await assertEmployeeInTenant(input.managerId, input.companyId))
  ) {
    return {
      ok: false as const,
      message: "Manager not in your company",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }

  const existingEmp = await db.employee.findUnique({ where: { email } });
  if (existingEmp) {
    return {
      ok: false as const,
      message: "Email already in use",
      status: 400,
      code: "VALIDATION" as const,
    };
  }
  const existingUser = await db.user.findUnique({ where: { email } });
  if (existingUser) {
    return {
      ok: false as const,
      message: "A user account with this email already exists",
      status: 400,
      code: "VALIDATION" as const,
    };
  }

  const empCode = await nextEmpCode(input.companyId);
  const plainTemp = generateTempPassword();
  const tempPassword = await bcrypt.hash(plainTemp, 12);

  const user = await db.user.create({
    data: {
      name: `${input.firstName} ${input.lastName}`,
      email,
      password: tempPassword,
      role: "EMPLOYEE",
      isActive: true,
      mustChangePassword: true,
      companyId: input.companyId,
    },
  });

  const employee = await db.employee.create({
    data: {
      empCode,
      userId: user.id,
      companyId: input.companyId,
      departmentId: input.departmentId,
      positionId: input.positionId,
      firstName: input.firstName,
      lastName: input.lastName,
      email,
      phone: input.phone || null,
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
      gender: input.gender || null,
      nationalId: input.nationalId || null,
      joiningDate: new Date(input.joiningDate),
      employmentType: input.employmentType || "FULL_TIME",
      workLocation: input.workLocation || "ON_SITE",
      biometricPin: input.biometricPin?.trim() || null,
      status: "ACTIVE",
      basicSalary: input.basicSalary ?? 0,
      managerId: input.managerId || null,
      address: input.address || null,
      city: input.city || null,
      country: input.country || null,
      bankName: input.bankName || null,
      bankAccount: input.bankAccount || null,
      avatar: input.avatar || null,
      cnicFront: input.cnicFront || null,
      cnicBack: input.cnicBack || null,
    },
  });

  if (input.emergencyName && input.emergencyPhone) {
    await db.emergencyContact.create({
      data: {
        employeeId: employee.id,
        name: input.emergencyName,
        relation: input.emergencyRelation || "Family",
        phone: input.emergencyPhone,
      },
    });
  }

  await db.onboardingChecklist.create({
    data: {
      employeeId: employee.id,
      stepsJson: JSON.stringify(DEFAULT_ONBOARDING_STEPS),
      progressPercent: 0,
    },
  });

  revalidateModule("employees", [
    "/dashboard/employees",
    `/dashboard/employees/${employee.id}`,
  ]);
  revalidateModule("onboarding");

  return {
    ok: true as const,
    employee,
    temporaryPassword: plainTemp,
    loginHint:
      "Share this one-time temporary password with the employee. They should change it from Settings after login.",
  };
}

export type EmployeePatch = {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  dateOfBirth?: string | Date | null;
  gender?: string | null;
  nationalId?: string | null;
  departmentId?: string;
  positionId?: string;
  joiningDate?: string | Date;
  confirmationDate?: string | Date | null;
  employmentType?: string;
  workLocation?: string | null;
  biometricPin?: string | null;
  status?: string;
  basicSalary?: number;
  managerId?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  systemRole?: string;
  avatar?: string | null;
  cnicFront?: string | null;
  cnicBack?: string | null;
  email?: string;
};

/** Same update as PUT /api/employees/[id] (including open payroll salary sync). */
export async function updateCompanyEmployee(params: {
  companyId: string;
  actorRole: string;
  employeeId: string;
  patch: EmployeePatch;
}) {
  const { companyId, actorRole, employeeId, patch } = params;
  if (!(await assertEmployeeInTenant(employeeId, companyId))) {
    return {
      ok: false as const,
      message: "Employee not found",
      status: 404,
      code: "NOT_FOUND" as const,
    };
  }
  if (
    patch.departmentId &&
    !(await assertDeptInTenant(patch.departmentId, companyId))
  ) {
    return {
      ok: false as const,
      message: "Department not in your company",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  if (
    patch.positionId &&
    !(await assertPositionInTenant(patch.positionId, companyId))
  ) {
    return {
      ok: false as const,
      message: "Position not in your company",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  if (
    patch.managerId &&
    !(await assertEmployeeInTenant(patch.managerId, companyId))
  ) {
    return {
      ok: false as const,
      message: "Manager not in your company",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  if (patch.systemRole === "SUPER_ADMIN" && actorRole !== "SUPER_ADMIN") {
    return {
      ok: false as const,
      message: "Only Super Admin can assign Super Admin role",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }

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
  } = patch;

  const employee = await db.employee.update({
    where: { id: employeeId },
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

  const userPatch: { name?: string; role?: string; avatar?: string | null } = {};
  if (firstName !== undefined || lastName !== undefined) {
    userPatch.name = `${firstName ?? employee.firstName} ${lastName ?? employee.lastName}`;
  }
  if (systemRole) userPatch.role = systemRole;
  if (avatar !== undefined) userPatch.avatar = avatar || null;
  if (Object.keys(userPatch).length > 0) {
    await db.user.update({
      where: { id: employee.userId },
      data: userPatch,
    });
  }

  if (basicSalary !== undefined) {
    const { syncOpenPayrollForEmployee } = await import(
      "@/lib/payroll-engine/sync-open-payroll"
    );
    const synced = await syncOpenPayrollForEmployee({
      employeeId,
      companyId,
      basicSalary: employee.basicSalary,
    });
    if (synced > 0) {
      revalidateModule("payroll");
    }
  }

  revalidateModule("employees", [
    "/dashboard/employees",
    `/dashboard/employees/${employeeId}`,
  ]);
  return { ok: true as const, employee };
}

export async function activateCompanyEmployee(params: {
  companyId: string;
  employeeId: string;
}) {
  if (!(await assertEmployeeInTenant(params.employeeId, params.companyId))) {
    return {
      ok: false as const,
      message: "Employee not found",
      status: 404,
      code: "NOT_FOUND" as const,
    };
  }
  const emp = await db.employee.findFirst({
    where: { id: params.employeeId, ...employeeTenantWhere(params.companyId) },
    select: { id: true, userId: true, status: true, email: true },
  });
  if (!emp) {
    return {
      ok: false as const,
      message: "Employee not found",
      status: 404,
      code: "NOT_FOUND" as const,
    };
  }
  if (emp.status === "ACTIVE") {
    return {
      ok: false as const,
      message: "Employee is already active",
      status: 400,
      code: "VALIDATION" as const,
    };
  }
  await db.employee.update({
    where: { id: params.employeeId },
    data: { status: "ACTIVE" },
  });
  await db.user.update({
    where: { id: emp.userId },
    data: { isActive: true },
  });
  revalidateModule("employees", [
    "/dashboard/employees",
    `/dashboard/employees/${params.employeeId}`,
  ]);
  return {
    ok: true as const,
    status: "ACTIVE" as const,
    email: emp.email,
  };
}

/** Soft-deactivate: same as DELETE /api/employees/[id] (not permanent delete). */
export async function deactivateCompanyEmployee(params: {
  companyId: string;
  employeeId: string;
}) {
  if (!(await assertEmployeeInTenant(params.employeeId, params.companyId))) {
    return {
      ok: false as const,
      message: "Employee not found",
      status: 404,
      code: "NOT_FOUND" as const,
    };
  }
  const emp = await db.employee.findFirst({
    where: { id: params.employeeId, ...employeeTenantWhere(params.companyId) },
    select: { id: true, userId: true, status: true },
  });
  if (!emp) {
    return {
      ok: false as const,
      message: "Employee not found",
      status: 404,
      code: "NOT_FOUND" as const,
    };
  }
  if (emp.status === "INACTIVE") {
    return {
      ok: false as const,
      message: "Employee is already inactive",
      status: 400,
      code: "VALIDATION" as const,
    };
  }
  await db.employee.update({
    where: { id: params.employeeId },
    data: { status: "INACTIVE" },
  });
  await db.user.update({
    where: { id: emp.userId },
    data: { isActive: false },
  });
  revalidateModule("employees", [
    "/dashboard/employees",
    `/dashboard/employees/${params.employeeId}`,
  ]);
  return { ok: true as const, status: "INACTIVE" as const };
}

/** Same as POST /api/employees/[id]/reset-password. Plain password once. */
export async function resetCompanyEmployeePassword(params: {
  companyId: string;
  actorUserId: string;
  actorRole: string;
  employeeId: string;
}) {
  if (!(await assertEmployeeInTenant(params.employeeId, params.companyId))) {
    return {
      ok: false as const,
      message: "Employee not found",
      status: 404,
      code: "NOT_FOUND" as const,
    };
  }
  const emp = await db.employee.findFirst({
    where: { id: params.employeeId, ...employeeTenantWhere(params.companyId) },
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
    return {
      ok: false as const,
      message: "Employee login not found",
      status: 404,
      code: "NOT_FOUND" as const,
    };
  }
  if (emp.user.role === "SUPER_ADMIN" && params.actorRole !== "SUPER_ADMIN") {
    return {
      ok: false as const,
      message: "Only Super Admin can reset a Super Admin password",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  if (emp.userId === params.actorUserId) {
    return {
      ok: false as const,
      message: "Use Settings → Change password for your own account",
      status: 400,
      code: "VALIDATION" as const,
    };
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
  return {
    ok: true as const,
    email: emp.user.email || emp.email,
    empCode: emp.empCode,
    name: `${emp.firstName} ${emp.lastName}`,
    temporaryPassword,
    note: "Share this password once. It will not be shown again.",
  };
}
