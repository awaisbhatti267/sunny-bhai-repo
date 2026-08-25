import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertApplicationInTenant } from "@/lib/tenant";
import { nextEmpCode } from "@/lib/hr-rules";
import { DEFAULT_ONBOARDING_STEPS } from "@/lib/onboarding";
import { generateTempPassword } from "@/lib/temp-password";
import { parseBody, serverError } from "@/lib/validate";
import { applicationPatchSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    if (!(await assertApplicationInTenant(id, tenant.companyId))) {
      return apiError("Application not found", 404, "NOT_FOUND");
    }

    const parsed = await parseBody(req, applicationPatchSchema);
    if (!parsed.ok) return parsed.error;
    const { status, notes } = parsed.data;

    const app = await db.application.update({
      where: { id },
      data: {
        status: status || undefined,
        notes: notes !== undefined ? notes : undefined,
      },
      include: {
        jobPosting: {
          include: {
            department: { include: { positions: true } },
          },
        },
      },
    });

    let hiredEmployee = null;
    let hireTempPassword: string | null = null;
    if (status === "HIRED") {
      const existingUser = await db.user.findUnique({
        where: { email: app.candidateEmail },
      });
      if (!existingUser) {
        const deptId = app.jobPosting.departmentId;
        const position =
          app.jobPosting.department.positions[0] ||
          (await db.position.findFirst({
            where: { companyId: tenant.companyId, departmentId: deptId },
          }));

        if (position) {
          const parts = app.candidateName.trim().split(/\s+/);
          const firstName = parts[0] || "New";
          const lastName = parts.slice(1).join(" ") || "Hire";
          const empCode = await nextEmpCode(tenant.companyId);
          hireTempPassword = generateTempPassword();
          const tempPassword = await bcrypt.hash(hireTempPassword, 12);

          hiredEmployee = await db.$transaction(async (tx) => {
            const user = await tx.user.create({
              data: {
                name: app.candidateName,
                email: app.candidateEmail,
                password: tempPassword,
                role: "EMPLOYEE",
                isActive: true,
                mustChangePassword: true,
                companyId: tenant.companyId,
              },
            });

            const employee = await tx.employee.create({
              data: {
                empCode,
                userId: user.id,
                companyId: tenant.companyId,
                departmentId: deptId,
                positionId: position.id,
                firstName,
                lastName,
                email: app.candidateEmail,
                phone: app.phone,
                joiningDate: new Date(),
                employmentType: app.jobPosting.type || "FULL_TIME",
                status: "ACTIVE",
                basicSalary: app.jobPosting.salaryMin || 0,
              },
            });

            await tx.onboardingChecklist.create({
              data: {
                employeeId: employee.id,
                stepsJson: JSON.stringify(DEFAULT_ONBOARDING_STEPS),
                progressPercent: 0,
              },
            });

            return employee;
          });
        }
      }
    }

    return Response.json({
      success: true,
      app,
      hiredEmployee,
      ...(hiredEmployee && hireTempPassword
        ? {
            temporaryPassword: hireTempPassword,
            loginHint:
              "Share this one-time temporary password with the new hire.",
          }
        : {}),
    });
  } catch (err) {
    return serverError("applications/[id]", err, "Failed");
  }
}
