import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { APPROVER_ROLES, HR_ROLES } from "@/lib/rbac";
import { applyRegularizationApproval } from "@/lib/attendance-regularization";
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
    const existing = await db.attendanceRegularizationRequest.findFirst({
      where: { id, companyId: tenant.companyId },
    });
    if (!existing) return apiError("Request not found", 404, "NOT_FOUND");

    const body = (await req.json()) as Record<string, unknown>;

    // Employee cancel own pending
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

      const updated = await db.attendanceRegularizationRequest.update({
        where: { id },
        data: { status: "CANCELLED" },
      });
      revalidateModule("attendance", [
        "/dashboard/attendance",
        "/dashboard/attendance/regularization",
      ]);
      return Response.json({ success: true, request: updated });
    }

    // HR / approver review (DB-backed role check below via requireRoles on JWT;
    // also accept FINANCE for payroll-adjacent attendance fixes)
    const reviewRoles = [
      ...new Set([...HR_ROLES, ...APPROVER_ROLES, "FINANCE"]),
    ];
    const roleErr = await requireRoles(tenant, reviewRoles);
    if (roleErr) return roleErr;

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

    const updated = await db.attendanceRegularizationRequest.update({
      where: { id },
      data: {
        status: parsed.data.status,
        reviewNote: parsed.data.reviewNote?.trim() || null,
        reviewerUserId: tenant.userId,
        reviewedAt: new Date(),
      },
    });

    if (parsed.data.status === "APPROVED") {
      await applyRegularizationApproval(id);
    }

    revalidateModule("attendance", [
      "/dashboard/attendance",
      "/dashboard/attendance/regularization",
      "/dashboard/attendance/physical",
    ]);

    return Response.json({ success: true, request: updated });
  } catch (err) {
    return serverError("regularization-review", err, "Failed to review request");
  }
}
