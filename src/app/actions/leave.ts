"use server";

import { db } from "@/lib/db";
import { APPROVER_ROLES } from "@/lib/rbac";
import {
  requireActionRoles,
  requireActionTenant,
  type ActionResult,
} from "@/lib/action-auth";
import { revalidateModule } from "@/lib/revalidate";
import { viaEmployee } from "@/lib/tenant";

export async function updateLeaveStatusAction(
  leaveId: string,
  status: "APPROVED" | "REJECTED" | "CANCELLED",
  comments?: string
): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  try {
    const existing = await db.leaveRequest.findFirst({
      where: { id: leaveId, ...viaEmployee(tenant.companyId) },
      include: { employee: { select: { userId: true } } },
    });
    if (!existing) return { ok: false, error: "Leave request not found" };

    if (status === "CANCELLED") {
      const isOwner = existing.employee.userId === tenant.userId;
      const isHr = APPROVER_ROLES.includes(
        tenant.role as (typeof APPROVER_ROLES)[number]
      );
      if (!isOwner && !isHr) {
        return { ok: false, error: "Only the requester or HR can cancel" };
      }
      await db.leaveRequest.update({
        where: { id: leaveId },
        data: {
          status: "CANCELLED",
          comments: comments || existing.comments,
        },
      });
    } else {
      const roleErr = requireActionRoles(tenant, APPROVER_ROLES);
      if (roleErr) return { ok: false, error: roleErr };
      await db.leaveRequest.update({
        where: { id: leaveId },
        data: {
          status,
          comments: comments || null,
          approvedById: tenant.userId,
          approvedAt: new Date(),
        },
      });
    }

    revalidateModule("leave", [`/dashboard/leave`]);
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to update leave" };
  }
}
