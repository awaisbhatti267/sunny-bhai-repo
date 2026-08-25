import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertEmployeeInTenant } from "@/lib/tenant";
import { getLeaveBalance, suggestSettlement } from "@/lib/hr-rules";
import { parseBody, serverError } from "@/lib/validate";
import { separationSuggestSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, separationSuggestSchema);
    if (!parsed.ok) return parsed.error;
    const { employeeId, noticePeriod } = parsed.data;

    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not found in your company", 403, "FORBIDDEN");
    }

    const employee = await db.employee.findFirst({
      where: { id: employeeId, user: { companyId: tenant.companyId } },
      select: { basicSalary: true },
    });
    if (!employee) {
      return apiError("Employee not found", 404, "NOT_FOUND");
    }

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
      // Encash only days not already APPROVED (pending is not encashable)
      unusedPaidLeaveDays += Math.max(0, bal.allowed - bal.usedApproved);
    }

    const notice =
      noticePeriod !== undefined && noticePeriod !== null
        ? Number(noticePeriod)
        : undefined;

    const settlementAmount = suggestSettlement({
      basicSalary: employee.basicSalary,
      unusedPaidLeaveDays,
      noticePeriodDays: notice,
    });

    return Response.json({
      success: true,
      settlementAmount,
      unusedPaidLeaveDays,
      basicSalary: employee.basicSalary,
    });
  } catch (err) {
    return serverError("separation/suggest", err, "Failed to suggest settlement");
  }
}
