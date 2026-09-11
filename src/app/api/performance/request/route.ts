import { apiError, requireTenant } from "@/lib/api-auth";
import { getMyEmployeeId } from "@/lib/tenant";
import { requestPerformanceReview } from "@/lib/ess-actions";
import { serverError } from "@/lib/validate";

/** Employee ESS: ask HR to share / schedule a performance review. */
export async function POST() {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  if (tenant.role !== "EMPLOYEE") {
    return apiError("Only employees can request a review this way", 403, "FORBIDDEN");
  }

  try {
    const myId = await getMyEmployeeId();
    if (!myId) {
      return apiError("No employee profile linked to your account", 400, "VALIDATION");
    }
    if (!tenant.companyId) return apiError("No company", 400);

    const saved = await requestPerformanceReview({
      companyId: tenant.companyId,
      employeeId: myId,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }

    return Response.json({ success: true, alert: saved.data });
  } catch (err) {
    return serverError("performance/request", err, "Failed to send request");
  }
}
