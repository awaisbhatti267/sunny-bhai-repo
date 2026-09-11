import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import {
  canReviewProfileRequest,
  canSubmitProfileChangeRequest,
  profileChangeFieldsSchema,
} from "@/lib/profile-change-request";
import { submitProfileChange } from "@/lib/ess-actions";
import { parseBody, serverError } from "@/lib/validate";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";

const createSchema = z.object({
  proposed: profileChangeFieldsSchema,
  note: z.string().trim().max(1000).optional().nullable(),
});

function canReviewAny(role: string) {
  return hasAnyRole(role, HR_ROLES);
}

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || undefined;
  const review = canReviewAny(tenant.role);

  try {
    const me = await db.employee.findFirst({
      where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
      select: { id: true },
    });

    const requests = await db.profileChangeRequest.findMany({
      where: {
        companyId: tenant.companyId,
        ...(status ? { status } : {}),
        ...(review
          ? {}
          : me
            ? { employeeId: me.id }
            : { employeeId: "__none__" }),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            empCode: true,
            email: true,
            department: { select: { name: true } },
            user: { select: { role: true } },
          },
        },
      },
    });

    // HR sees employee requests; Super Admin also sees HR→Admin queue
    const visible = review
      ? requests.filter((r) =>
          canReviewProfileRequest(tenant.role, r.employee.user?.role ?? "EMPLOYEE")
        )
      : requests;

    return Response.json({
      success: true,
      requests: visible,
      canReview: review,
    });
  } catch (err) {
    return serverError("profile-change-list", err, "Failed to list requests");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  if (!canSubmitProfileChangeRequest(tenant.role)) {
    return apiError(
      "Super Admin updates profile directly — no request needed",
      403,
      "FORBIDDEN"
    );
  }

  try {
    const parsed = await parseBody(req, createSchema);
    if (!parsed.ok) return parsed.error;

    const me = await db.employee.findFirst({
      where: {
        userId: tenant.userId,
        user: { companyId: tenant.companyId },
        status: "ACTIVE",
      },
      select: { id: true },
    });
    if (!me) return apiError("No employee profile linked", 400);

    const saved = await submitProfileChange({
      companyId: tenant.companyId,
      employeeId: me.id,
      role: tenant.role,
      proposed: parsed.data.proposed,
      note: parsed.data.note,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }

    return Response.json({ success: true, request: saved.data });
  } catch (err) {
    return serverError(
      "profile-change-create",
      err,
      "Failed to submit profile change request"
    );
  }
}
