import { db } from "@/lib/db";
import {
  APPROVER_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { leaveStatusSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { id } = await params;
  try {
    const parsed = await parseBody(req, leaveStatusSchema);
    if (!parsed.ok) return parsed.error;
    const { status, comments, approvedPayImpact, hrOverrideReason } = parsed.data;

    // Preserve prior behavior: only APPROVED / REJECTED / CANCELLED
    if (!["APPROVED", "REJECTED", "CANCELLED"].includes(status)) {
      return apiError("Invalid status", 400, "VALIDATION");
    }

    const existing = await db.leaveRequest.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
      include: {
        employee: { select: { userId: true } },
        leaveType: { select: { isPaid: true, id: true } },
      },
    });
    if (!existing) return apiError("Leave request not found", 404, "NOT_FOUND");

    if (status === "CANCELLED") {
      const isOwner = existing.employee.userId === tenant.userId;
      const isHr = APPROVER_ROLES.includes(
        tenant.role as (typeof APPROVER_ROLES)[number]
      );
      if (!isOwner && !isHr) {
        return apiError("Only the requester or HR can cancel", 403, "FORBIDDEN");
      }

      const leave = await db.leaveRequest.update({
        where: { id },
        data: {
          status: "CANCELLED",
          comments: comments || existing.comments,
        },
      });
      const { revalidateModule } = await import("@/lib/revalidate");
      revalidateModule("leave");
      return Response.json({ success: true, leave });
    }

    const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
    if (roleErr) return roleErr;

    if (status === "APPROVED") {
      const impact =
        approvedPayImpact ??
        (existing.leaveType.isPaid ? "PAID" : "UNPAID");

      if (impact === "PAID") {
        const { getLeaveBalance } = await import("@/lib/hr-rules");
        const bal = await getLeaveBalance({
          employeeId: existing.employeeId,
          leaveTypeId: existing.leaveTypeId,
        });
        if (bal.remaining < existing.totalDays) {
          return apiError(
            "Insufficient leave balance to approve as paid leave",
            422,
            "VALIDATION"
          );
        }
      }

      const leave = await db.leaveRequest.update({
        where: { id },
        data: {
          status,
          comments: comments || null,
          approvedById: tenant.userId,
          approvedAt: new Date(),
          approvedPayImpact: impact,
          hrOverrideReason: hrOverrideReason?.trim() || null,
        },
      });

      const { revalidateModule } = await import("@/lib/revalidate");
      revalidateModule("leave");
      return Response.json({ success: true, leave });
    }

    const leave = await db.leaveRequest.update({
      where: { id },
      data: {
        status,
        comments: comments || null,
        approvedById: tenant.userId,
        approvedAt: new Date(),
      },
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("leave");
    return Response.json({ success: true, leave });
  } catch (err) {
    return serverError("leave/[id]", err, "Failed to update");
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { id } = await params;
  try {
    const existing = await db.leaveRequest.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
      include: { employee: { select: { userId: true } } },
    });
    if (!existing) return apiError("Leave request not found", 404, "NOT_FOUND");

    const isOwner = existing.employee.userId === tenant.userId;
    const isHr = APPROVER_ROLES.includes(
      tenant.role as (typeof APPROVER_ROLES)[number]
    );
    if (!isOwner && !isHr) {
      return apiError("Only the requester or HR can delete", 403, "FORBIDDEN");
    }
    if (!isHr && existing.status === "APPROVED") {
      return apiError(
        "Approved leave cannot be deleted. Ask HR to cancel it first.",
        400,
        "VALIDATION"
      );
    }

    await db.leaveRequest.delete({ where: { id } });
    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("leave");
    return Response.json({ success: true });
  } catch (err) {
    return serverError("leave/[id]", err, "Failed to delete");
  }
}
