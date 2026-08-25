import {
  APPROVER_ROLES,
  apiError,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { assertEmployeeInTenant, assertLeaveTypeInTenant } from "@/lib/tenant";
import { getLeaveBalance } from "@/lib/hr-rules";
import { parseQuery, serverError } from "@/lib/validate";
import { leaveBalanceQuerySchema } from "@/lib/validators";

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const q = parseQuery(new URL(req.url).searchParams, leaveBalanceQuerySchema);
  if (!q.ok) return q.error;
  const { employeeId, leaveTypeId, year } = q.data;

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

  try {
    const balance = await getLeaveBalance({
      employeeId,
      leaveTypeId,
      year,
    });
    return Response.json({ success: true, ...balance });
  } catch (err) {
    return serverError("leave/balance", err, "Failed to compute leave balance");
  }
}
