import { db } from "@/lib/db";
import {
  APPROVER_ROLES,
  apiError,
  requireSelfOrRoles,
  requireTenant,
  resolveEssEmployeeId,
} from "@/lib/api-auth";
import {
  assertEmployeeInTenant,
  assertLeaveTypeInTenant,
} from "@/lib/tenant";
import {
  getLeaveBalance,
  hasOverlappingLeave,
  leaveChargeableDays,
} from "@/lib/hr-rules";
import { parseBody, serverError } from "@/lib/validate";
import { leaveCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, leaveCreateSchema);
    if (!parsed.ok) return parsed.error;
    const {
      employeeId: bodyEmployeeId,
      leaveTypeId,
      fromDate,
      toDate,
      reason,
    } = parsed.data;

    const resolved = await resolveEssEmployeeId(tenant, bodyEmployeeId);
    if (resolved.error) return resolved.error;
    const employeeId = resolved.employeeId;

    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not found in your company", 403, "FORBIDDEN");
    }

    const selfErr = await requireSelfOrRoles(tenant, employeeId, [
      ...APPROVER_ROLES,
    ]);
    if (selfErr) return selfErr;
    if (!(await assertLeaveTypeInTenant(leaveTypeId, tenant.companyId))) {
      return apiError("Leave type not found in your company", 403, "FORBIDDEN");
    }

    const from = new Date(fromDate);
    const to = new Date(toDate);
    const totalDays = await leaveChargeableDays(from, to, tenant.companyId);
    if (totalDays < 1) {
      return apiError(
        "Invalid date range (no chargeable days after holidays)",
        400,
        "VALIDATION"
      );
    }

    if (await hasOverlappingLeave({ employeeId, fromDate: from, toDate: to })) {
      return apiError(
        "Overlapping leave request already exists for these dates",
        409,
        "CONFLICT"
      );
    }

    const balance = await getLeaveBalance({
      employeeId,
      leaveTypeId,
      year: from.getFullYear(),
    });

    if (balance.isPaid && totalDays > balance.remaining) {
      return apiError(
        `Insufficient leave balance. Remaining: ${balance.remaining} day(s)` +
          (balance.usedPending > 0
            ? ` (${balance.usedPending} pending reserved)`
            : ""),
        422,
        "VALIDATION"
      );
    }

    const leave = await db.leaveRequest.create({
      data: {
        employeeId,
        companyId: tenant.companyId,
        leaveTypeId,
        fromDate: from,
        toDate: to,
        totalDays,
        reason,
        status: "PENDING",
      },
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("leave", ["/dashboard"]);

    return Response.json({ success: true, leave, balance });
  } catch (err) {
    return serverError("leave", err, "Failed to submit leave request");
  }
}
