import { apiError, requireTenant } from "@/lib/api-auth";
import { getMyEmployeeId } from "@/lib/tenant";
import { computeLiveEarnings } from "@/lib/payroll-engine/live-estimate";
import { serverError } from "@/lib/validate";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  try {
    const employeeId = await getMyEmployeeId();
    if (!employeeId) {
      return apiError("No employee profile linked", 400);
    }

    const earnings = await computeLiveEarnings(
      employeeId,
      tenant.companyId
    );
    if (!earnings) {
      // Not a server fault — missing payroll config / employee context
      return apiError(
        "Payroll settings are incomplete. Ask HR to open Settings → Payroll settings once.",
        404
      );
    }

    return Response.json({ success: true, earnings });
  } catch (err) {
    return serverError("earnings/live", err, "Failed to load live earnings");
  }
}
