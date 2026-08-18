import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertEmployeeInTenant, viaEmployee } from "@/lib/tenant";
import {
  DEFAULT_CLEARANCE_ITEMS,
  getLeaveBalance,
  suggestSettlement,
} from "@/lib/hr-rules";
import { parseBody, serverError } from "@/lib/validate";
import { separationCreateSchema } from "@/lib/validators";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const records = await db.exitRecord.findMany({
      where: viaEmployee(tenant.companyId),
      include: {
        employee: {
          select: {
            id: true,
            empCode: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return Response.json({ success: true, records });
  } catch (err) {
    return serverError("separation/GET", err, "Failed to list separations");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, separationCreateSchema);
    if (!parsed.ok) return parsed.error;
    const {
      employeeId,
      separationType,
      resignationDate,
      lastWorkingDate,
      noticePeriod,
      exitInterviewDate,
      reason,
      clearanceStatus,
      settlementAmount,
    } = parsed.data;

    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not found in your company", 403, "FORBIDDEN");
    }

    const lwd = new Date(lastWorkingDate);
    const notice =
      noticePeriod !== undefined && noticePeriod !== null
        ? Number(noticePeriod)
        : null;

    let amount: number | null =
      settlementAmount !== undefined && settlementAmount !== null
        ? Number(settlementAmount)
        : null;

    if (amount === null || Number.isNaN(amount)) {
      const employee = await db.employee.findFirst({
        where: { id: employeeId, user: { companyId: tenant.companyId } },
        select: { basicSalary: true },
      });
      const paidLeaveTypes = await db.leaveType.findMany({
        where: { companyId: tenant.companyId, isPaid: true },
        select: { id: true },
      });
      let unusedPaidLeaveDays = 0;
      for (const lt of paidLeaveTypes) {
        const bal = await getLeaveBalance({
          employeeId,
          leaveTypeId: lt.id,
        });
        unusedPaidLeaveDays += Math.max(0, bal.allowed - bal.usedApproved);
      }
      amount = suggestSettlement({
        basicSalary: employee?.basicSalary ?? 0,
        unusedPaidLeaveDays,
        noticePeriodDays: notice ?? undefined,
      });
    }

    const record = await db.$transaction(async (tx) => {
      const exit = await tx.exitRecord.create({
        data: {
          employeeId,
          separationType,
          resignationDate: resignationDate ? new Date(resignationDate) : null,
          lastWorkingDate: lwd,
          lastWorkingDay: lwd,
          noticePeriod: notice,
          exitInterviewDate: exitInterviewDate
            ? new Date(exitInterviewDate)
            : null,
          reason: reason || null,
          clearanceStatus: clearanceStatus || "PENDING",
          settlementAmount: amount,
          clearanceJson: JSON.stringify(DEFAULT_CLEARANCE_ITEMS),
          status: "INITIATED",
        },
      });

      const emp = await tx.employee.update({
        where: { id: employeeId },
        data: { status: "TERMINATED" },
      });
      await tx.user.update({
        where: { id: emp.userId },
        data: { isActive: false },
      });

      return exit;
    });

    return Response.json({ success: true, record });
  } catch (err) {
    return serverError("separation", err, "Failed");
  }
}
