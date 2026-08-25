import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { HR_ROLES } from "@/lib/rbac";
import {
  applyProfileChangeApproval,
  canReviewProfileRequest,
} from "@/lib/profile-change-request";
import { serverError } from "@/lib/validate";
import { revalidateModule } from "@/lib/revalidate";

const reviewSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().max(1000).optional().nullable(),
});

const cancelSchema = z.object({
  status: z.literal("CANCELLED"),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  try {
    const existing = await db.profileChangeRequest.findFirst({
      where: { id, companyId: tenant.companyId },
    });
    if (!existing) return apiError("Request not found", 404, "NOT_FOUND");

    const body = (await req.json()) as Record<string, unknown>;

    if (body?.status === "CANCELLED") {
      const parsed = cancelSchema.safeParse(body);
      if (!parsed.success) return apiError("Invalid body", 400, "VALIDATION");

      const me = await db.employee.findFirst({
        where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
        select: { id: true },
      });
      if (!me || me.id !== existing.employeeId) {
        return apiError("Only the requester can cancel", 403, "FORBIDDEN");
      }
      if (existing.status !== "PENDING") {
        return apiError("Only pending requests can be cancelled", 400);
      }

      const updated = await db.profileChangeRequest.update({
        where: { id },
        data: { status: "CANCELLED" },
      });
      revalidateModule("settings", [
        "/dashboard",
        "/dashboard/settings",
        "/dashboard/settings/profile-requests",
      ]);
      return Response.json({ success: true, request: updated });
    }

    const roleErr = await requireRoles(tenant, [...HR_ROLES]);
    if (roleErr) return roleErr;

    const requester = await db.employee.findFirst({
      where: { id: existing.employeeId, companyId: tenant.companyId },
      select: {
        userId: true,
        user: { select: { role: true } },
      },
    });
    const requesterRole = requester?.user?.role ?? "EMPLOYEE";

    if (!canReviewProfileRequest(tenant.role, requesterRole)) {
      return apiError(
        requesterRole === "HR_MANAGER" || requesterRole === "HR"
          ? "Only Super Admin can review HR profile requests"
          : "Not allowed to review this request",
        403,
        "FORBIDDEN"
      );
    }

    if (requester?.userId === tenant.userId) {
      return apiError("You cannot review your own request", 403, "FORBIDDEN");
    }

    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        parsed.error.issues[0]?.message || "Invalid",
        400,
        "VALIDATION"
      );
    }
    if (existing.status !== "PENDING") {
      return apiError("Request already reviewed", 400);
    }

    if (
      parsed.data.status === "REJECTED" &&
      !parsed.data.reviewNote?.trim()
    ) {
      return apiError(
        "Please add a note explaining the rejection",
        400,
        "VALIDATION"
      );
    }

    if (parsed.data.status === "APPROVED") {
      await applyProfileChangeApproval({
        employeeId: existing.employeeId,
        proposedJson: existing.proposedJson,
      });
    }

    const updated = await db.profileChangeRequest.update({
      where: { id },
      data: {
        status: parsed.data.status,
        reviewNote: parsed.data.reviewNote?.trim() || null,
        reviewerUserId: tenant.userId,
        reviewedAt: new Date(),
      },
    });

    revalidateModule("settings", [
      "/dashboard",
      "/dashboard/settings",
      "/dashboard/settings/profile-requests",
    ]);
    revalidateModule("employees", ["/dashboard/employees"]);

    return Response.json({ success: true, request: updated });
  } catch (err) {
    return serverError(
      "profile-change-review",
      err,
      "Failed to review profile change request"
    );
  }
}
