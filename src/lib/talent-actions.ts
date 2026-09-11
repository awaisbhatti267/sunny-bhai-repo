import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  assertApplicationInTenant,
  assertEmployeeInTenant,
} from "@/lib/tenant";
import {
  DEFAULT_CLEARANCE_ITEMS,
  getLeaveBalance,
  nextEmpCode,
  suggestSettlement,
} from "@/lib/hr-rules";
import { DEFAULT_ONBOARDING_STEPS } from "@/lib/onboarding";
import { generateTempPassword } from "@/lib/temp-password";
import { revalidateModule } from "@/lib/revalidate";

export async function suggestSeparationSettlement(params: {
  companyId: string;
  employeeId: string;
  noticePeriod?: number | null;
}) {
  if (!(await assertEmployeeInTenant(params.employeeId, params.companyId))) {
    return {
      ok: false as const,
      message: "Employee not found in your company",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  const employee = await db.employee.findFirst({
    where: { id: params.employeeId, user: { companyId: params.companyId } },
    select: { basicSalary: true },
  });
  if (!employee) {
    return {
      ok: false as const,
      message: "Employee not found",
      status: 404,
      code: "NOT_FOUND" as const,
    };
  }
  const paidLeaveTypes = await db.leaveType.findMany({
    where: { companyId: params.companyId, isPaid: true },
    select: { id: true },
  });
  let unusedPaidLeaveDays = 0;
  for (const lt of paidLeaveTypes) {
    const bal = await getLeaveBalance({
      employeeId: params.employeeId,
      leaveTypeId: lt.id,
    });
    unusedPaidLeaveDays += Math.max(0, bal.allowed - bal.usedApproved);
  }
  const notice =
    params.noticePeriod !== undefined && params.noticePeriod !== null
      ? Number(params.noticePeriod)
      : undefined;
  const settlementAmount = suggestSettlement({
    basicSalary: employee.basicSalary,
    unusedPaidLeaveDays,
    noticePeriodDays: notice,
  });
  return {
    ok: true as const,
    settlementAmount,
    unusedPaidLeaveDays,
    basicSalary: employee.basicSalary,
  };
}

/** Same as POST /api/separation (F&F suggest + terminate login). */
export async function createExitRecord(input: {
  companyId: string;
  employeeId: string;
  separationType: string;
  lastWorkingDate: string | Date;
  resignationDate?: string | null;
  noticePeriod?: number | null;
  exitInterviewDate?: string | null;
  reason?: string | null;
  clearanceStatus?: string | null;
  settlementAmount?: number | null;
}) {
  if (!(await assertEmployeeInTenant(input.employeeId, input.companyId))) {
    return {
      ok: false as const,
      message: "Employee not found in your company",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  const existing = await db.exitRecord.findUnique({
    where: { employeeId: input.employeeId },
    select: { id: true, status: true },
  });
  if (existing) {
    return {
      ok: false as const,
      message: "An exit record already exists for this employee. Open Separation.",
      status: 400,
      code: "VALIDATION" as const,
    };
  }

  const lwd = new Date(input.lastWorkingDate);
  const notice =
    input.noticePeriod !== undefined && input.noticePeriod !== null
      ? Number(input.noticePeriod)
      : null;
  let amount: number | null =
    input.settlementAmount !== undefined && input.settlementAmount !== null
      ? Number(input.settlementAmount)
      : null;
  if (amount === null || Number.isNaN(amount)) {
    const suggested = await suggestSeparationSettlement({
      companyId: input.companyId,
      employeeId: input.employeeId,
      noticePeriod: notice,
    });
    if (!suggested.ok) return suggested;
    amount = suggested.settlementAmount;
  }

  try {
    const record = await db.$transaction(async (tx) => {
      const exit = await tx.exitRecord.create({
        data: {
          employeeId: input.employeeId,
          separationType: input.separationType,
          resignationDate: input.resignationDate
            ? new Date(input.resignationDate)
            : null,
          lastWorkingDate: lwd,
          lastWorkingDay: lwd,
          noticePeriod: notice,
          exitInterviewDate: input.exitInterviewDate
            ? new Date(input.exitInterviewDate)
            : null,
          reason: input.reason || null,
          clearanceStatus: input.clearanceStatus || "PENDING",
          settlementAmount: amount,
          clearanceJson: JSON.stringify(DEFAULT_CLEARANCE_ITEMS),
          status: "INITIATED",
        },
      });
      const emp = await tx.employee.update({
        where: { id: input.employeeId },
        data: { status: "TERMINATED" },
      });
      await tx.user.update({
        where: { id: emp.userId },
        data: { isActive: false },
      });
      return exit;
    });
    revalidateModule("separation");
    revalidateModule("employees", [
      "/dashboard/employees",
      `/dashboard/employees/${input.employeeId}`,
    ]);
    return { ok: true as const, record };
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes("Unique constraint")
        ? "An exit record already exists for this employee."
        : "Failed to start exit";
    return {
      ok: false as const,
      message: msg,
      status: 400,
      code: "VALIDATION" as const,
    };
  }
}

/** Same as PATCH /api/applications/[id] (Hired may create a login). */
export async function patchApplicationStatus(params: {
  companyId: string;
  applicationId: string;
  status?: string;
  notes?: string | null;
}) {
  if (!(await assertApplicationInTenant(params.applicationId, params.companyId))) {
    return {
      ok: false as const,
      message: "Application not found",
      status: 404,
      code: "NOT_FOUND" as const,
    };
  }
  const status = params.status || undefined;
  const app = await db.application.update({
    where: { id: params.applicationId },
    data: {
      status,
      notes: params.notes !== undefined ? params.notes : undefined,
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
          where: { companyId: params.companyId, departmentId: deptId },
        }));
      if (position) {
        const parts = app.candidateName.trim().split(/\s+/);
        const firstName = parts[0] || "New";
        const lastName = parts.slice(1).join(" ") || "Hire";
        const empCode = await nextEmpCode(params.companyId);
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
              companyId: params.companyId,
            },
          });
          const employee = await tx.employee.create({
            data: {
              empCode,
              userId: user.id,
              companyId: params.companyId,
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

  revalidateModule("recruitment");
  if (hiredEmployee) revalidateModule("employees");
  return {
    ok: true as const,
    app,
    hiredEmployee,
    temporaryPassword: hiredEmployee && hireTempPassword ? hireTempPassword : null,
    loginHint:
      hiredEmployee && hireTempPassword
        ? "Share this one-time temporary password with the new hire."
        : null,
  };
}

/** Same as POST /api/interviews (also sets application INTERVIEW). */
export async function scheduleInterview(input: {
  companyId: string;
  applicationId: string;
  scheduledAt: string | Date;
  type?: string | null;
  duration?: number | null;
  location?: string | null;
  notes?: string | null;
}) {
  if (!(await assertApplicationInTenant(input.applicationId, input.companyId))) {
    return {
      ok: false as const,
      message: "Application not found",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  const interview = await db.interview.create({
    data: {
      applicationId: input.applicationId,
      type: input.type || "HR",
      scheduledAt: new Date(input.scheduledAt),
      duration: input.duration ? Number(input.duration) : 60,
      location: input.location || null,
      notes: input.notes || null,
    },
  });
  await db.application.update({
    where: { id: input.applicationId },
    data: { status: "INTERVIEW" },
  });
  revalidateModule("recruitment");
  return { ok: true as const, interview };
}

/** Same as POST /api/performance. */
export async function createPerformanceReview(input: {
  companyId: string;
  employeeId: string;
  reviewerId: string;
  period: string;
  type?: string | null;
  kpiScore?: number | null;
  behaviorScore?: number | null;
  strengths?: string | null;
  improvements?: string | null;
  goals?: string | null;
  reviewDate?: string | Date | null;
}) {
  if (!(await assertEmployeeInTenant(input.employeeId, input.companyId))) {
    return {
      ok: false as const,
      message: "Employee not in your company",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  if (!(await assertEmployeeInTenant(input.reviewerId, input.companyId))) {
    return {
      ok: false as const,
      message: "Reviewer not in your company",
      status: 403,
      code: "FORBIDDEN" as const,
    };
  }
  const overall =
    input.kpiScore != null && input.behaviorScore != null
      ? (Number(input.kpiScore) + Number(input.behaviorScore)) / 2
      : null;
  let rating = "MEETS";
  if (overall !== null) {
    if (overall >= 4.5) rating = "OUTSTANDING";
    else if (overall >= 3.5) rating = "EXCEEDS";
    else if (overall >= 2.5) rating = "MEETS";
    else if (overall >= 1.5) rating = "NEEDS_IMPROVEMENT";
    else rating = "UNSATISFACTORY";
  }
  const review = await db.performanceReview.create({
    data: {
      employeeId: input.employeeId,
      companyId: input.companyId,
      reviewerId: input.reviewerId,
      period: input.period,
      type: input.type || "ANNUAL",
      kpiScore: input.kpiScore != null ? Number(input.kpiScore) : null,
      behaviorScore: input.behaviorScore != null ? Number(input.behaviorScore) : null,
      overallScore: overall,
      rating,
      strengths: input.strengths || null,
      improvements: input.improvements || null,
      goals: input.goals || null,
      status: "PENDING",
      reviewDate: input.reviewDate ? new Date(input.reviewDate) : new Date(),
    },
  });
  revalidateModule("performance");
  return { ok: true as const, review };
}
