import { db } from "@/lib/db";
import { APPROVER_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { companyTenantWhere } from "@/lib/tenant";
import { createPerformanceReview } from "@/lib/talent-actions";
import { parseBody, serverError } from "@/lib/validate";
import { performanceCreateSchema } from "@/lib/validators";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
  if (roleErr) return roleErr;

  try {
    const reviews = await db.performanceReview.findMany({
      where: companyTenantWhere(tenant.companyId),
      include: {
        employee: {
          select: {
            id: true,
            empCode: true,
            firstName: true,
            lastName: true,
          },
        },
        reviewer: {
          select: {
            id: true,
            empCode: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return Response.json({ success: true, reviews });
  } catch (err) {
    return serverError("performance/GET", err, "Failed to list reviews");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, performanceCreateSchema);
    if (!parsed.ok) return parsed.error;
    if (!tenant.companyId) {
      return apiError("No company on this account", 403, "FORBIDDEN");
    }
    const saved = await createPerformanceReview({
      companyId: tenant.companyId,
      ...parsed.data,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }
    return Response.json({ success: true, review: saved.review });
  } catch (err) {
    return serverError("performance", err, "Failed to create review");
  }
}
