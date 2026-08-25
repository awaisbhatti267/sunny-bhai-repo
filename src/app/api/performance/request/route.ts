import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { getMyEmployeeId } from "@/lib/tenant";
import { revalidateModule } from "@/lib/revalidate";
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

    const me = await db.employee.findFirst({
      where: { id: myId },
      select: { firstName: true, lastName: true, empCode: true },
    });

    const name = me
      ? `${me.firstName} ${me.lastName} (${me.empCode})`
      : "An employee";

    const alert = await db.alert.create({
      data: {
        companyId: tenant.companyId,
        type: "PERFORMANCE_REQUEST",
        title: `Performance review requested — ${name}`,
        message: `${name} requested that HR share or schedule their performance review.`,
        targetRole: "HR_MANAGER",
        scheduledAt: new Date(),
        isSent: false,
      },
    });

    revalidateModule("alerts");
    revalidateModule("performance");
    return Response.json({ success: true, alert });
  } catch (err) {
    return serverError("performance/request", err, "Failed to send request");
  }
}
