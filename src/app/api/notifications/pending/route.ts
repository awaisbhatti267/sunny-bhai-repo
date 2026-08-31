import { unstable_cache } from "next/cache";
import { requireTenant, apiError } from "@/lib/api-auth";
import { getPendingApprovals } from "@/lib/pending-approvals";
import { serverError } from "@/lib/validate";

function cachedPending(companyId: string, role: string, userId: string) {
  return unstable_cache(
    () => getPendingApprovals({ companyId, role, userId }),
    ["pending-inbox", companyId, role, userId],
    { 
      revalidate: 5,  // Reduced from 30 seconds to 5 seconds
      tags: ["pending-inbox", `pending-${companyId}`]
    }
  )();
}

/** Live pending approvals inbox for topbar Bell (role-aware). */
export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  try {
    const pending = await cachedPending(
      tenant.companyId,
      tenant.role,
      tenant.userId
    );
    return Response.json({ success: true, ...pending });
  } catch (err) {
    return serverError(
      "notifications/pending",
      err,
      "Failed to load pending notifications"
    );
  }
}
