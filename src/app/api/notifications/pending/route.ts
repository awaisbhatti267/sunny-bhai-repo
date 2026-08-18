import { requireTenant, apiError } from "@/lib/api-auth";
import { getPendingApprovals } from "@/lib/pending-approvals";
import { serverError } from "@/lib/validate";

/** Live pending approvals inbox for topbar Bell (role-aware). */
export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  try {
    const pending = await getPendingApprovals({
      companyId: tenant.companyId,
      role: tenant.role,
      userId: tenant.userId,
    });
    return Response.json({ success: true, ...pending });
  } catch (err) {
    return serverError(
      "notifications/pending",
      err,
      "Failed to load pending notifications"
    );
  }
}
