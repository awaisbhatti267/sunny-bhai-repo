import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import {
  HR_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import {
  assertDeptInTenant,
  assertEmployeeInTenant,
  assertPositionInTenant,
} from "@/lib/tenant";
import { nextEmpCode } from "@/lib/hr-rules";
import { DEFAULT_ONBOARDING_STEPS } from "@/lib/onboarding";
import { parseBody, serverError } from "@/lib/validate";
import { employeeCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, employeeCreateSchema);
    if (!parsed.ok) return parsed.error;
    const {
      firstName,
      lastName,
      email,
      phone,
      dateOfBirth,
      gender,
      nationalId,
      departmentId,
      positionId,
      joiningDate,
      employmentType,
      workLocation,
      basicSalary,
      managerId,
      address,
      city,
      country,
      bankName,
      bankAccount,
      emergencyName,
      emergencyRelation,
      emergencyPhone,
      avatar,
      cnicFront,
      cnicBack,
    } = parsed.data;

    if (!(await assertDeptInTenant(departmentId, tenant.companyId))) {
      return apiError("Department not in your company", 403, "FORBIDDEN");
    }
    if (!(await assertPositionInTenant(positionId, tenant.companyId))) {
      return apiError("Position not in your company", 403, "FORBIDDEN");
    }
    if (
      managerId &&
      !(await assertEmployeeInTenant(managerId, tenant.companyId))
    ) {
      return apiError("Manager not in your company", 403, "FORBIDDEN");
    }

    const existingEmp = await db.employee.findUnique({ where: { email } });
    if (existingEmp) {
      return apiError("Email already in use", 400, "VALIDATION");
    }

    const existingUser = await db.user.findUnique({ where: { email } });
    if (existingUser) {
      return apiError(
        "A user account with this email already exists",
        400,
        "VALIDATION"
      );
    }

    const empCode = await nextEmpCode(tenant.companyId);
    const tempPassword = await bcrypt.hash("Welcome@123", 12);

    const user = await db.user.create({
      data: {
        name: `${firstName} ${lastName}`,
        email,
        password: tempPassword,
        role: "EMPLOYEE",
        isActive: true,
        companyId: tenant.companyId,
      },
    });

    const employee = await db.employee.create({
      data: {
        empCode,
        userId: user.id,
        departmentId,
        positionId,
        firstName,
        lastName,
        email,
        phone: phone || null,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        gender: gender || null,
        nationalId: nationalId || null,
        joiningDate: new Date(joiningDate),
        employmentType: employmentType || "FULL_TIME",
        workLocation: workLocation || "ON_SITE",
        status: "ACTIVE",
        basicSalary: basicSalary ?? 0,
        managerId: managerId || null,
        address: address || null,
        city: city || null,
        country: country || null,
        bankName: bankName || null,
        bankAccount: bankAccount || null,
        avatar: avatar || null,
        cnicFront: cnicFront || null,
        cnicBack: cnicBack || null,
      },
    });

    if (emergencyName && emergencyPhone) {
      await db.emergencyContact.create({
        data: {
          employeeId: employee.id,
          name: emergencyName,
          relation: emergencyRelation || "Family",
          phone: emergencyPhone,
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

    return NextResponse.json({ success: true, employee });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message.includes("Unique constraint")
        ? "Email already exists in the system"
        : "Failed to create employee";
    return serverError("employees", err, msg);
  }
}
