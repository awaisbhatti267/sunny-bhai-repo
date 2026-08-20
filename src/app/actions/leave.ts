"use server";

import { db } from "@/lib/db";
import { APPROVER_ROLES } from "@/lib/rbac";
import {
  requireActionRoles,
  requireActionTenant,
  type ActionResult,
} from "@/lib/action-auth";
import { getLeaveBalance } from "@/lib/hr-rules";
import { revalidateModule } from "@/lib/revalidate";
import { viaEmployee } from "@/lib/tenant";

export async function updateLeaveStatusAction(
  leaveId: string,
  status: "APPROVED" | "REJECTED" | "CANCELLED",
  options?: {
    comments?: string;
    approvedPayImpact?: "PAID" | "UNPAID";
    hrOverrideReason?: string;
  }
): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  try {
    const existing = await db.leaveRequest.findFirst({
      where: { id: leaveId, ...viaEmployee(tenant.companyId) },
      include: {
        employee: { select: { userId: true } },
        leaveType: { select: { isPaid: true, id: true } },
      },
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
          comments: options?.comments || existing.comments,
        },
      });
    } else {
      const roleErr = requireActionRoles(tenant, APPROVER_ROLES);
      if (roleErr) return { ok: false, error: roleErr };

      if (status === "APPROVED") {
        const impact =
          options?.approvedPayImpact ??
          (existing.leaveType.isPaid ? "PAID" : "UNPAID");

        if (impact === "PAID") {
          const bal = await getLeaveBalance({
            employeeId: existing.employeeId,
            leaveTypeId: existing.leaveTypeId,
          });
          if (bal.remaining < existing.totalDays) {
            return {
              ok: false,
              error: "Insufficient balance to approve as paid leave",
            };
          }
        }

        await db.leaveRequest.update({
          where: { id: leaveId },
          data: {
            status,
            comments: options?.comments || null,
            approvedById: tenant.userId,
            approvedAt: new Date(),
            approvedPayImpact: impact,
            hrOverrideReason: options?.hrOverrideReason?.trim() || null,
          },
        });
      } else {
        await db.leaveRequest.update({
          where: { id: leaveId },
          data: {
            status,
            comments: options?.comments || null,
            approvedById: tenant.userId,
            approvedAt: new Date(),
          },
        });
      }
    }

    revalidateModule("leave", [`/dashboard/leave`]);
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to update leave" };
  }
}

export async function deleteLeaveAction(
  leaveId: string
): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  try {
    const existing = await db.leaveRequest.findFirst({
      where: { id: leaveId, ...viaEmployee(tenant.companyId) },
      include: { employee: { select: { userId: true } } },
    });
    if (!existing) return { ok: false, error: "Leave request not found" };

    const isOwner = existing.employee.userId === tenant.userId;
    const isHr = APPROVER_ROLES.includes(
      tenant.role as (typeof APPROVER_ROLES)[number]
    );

    if (!isOwner && !isHr) {
      return { ok: false, error: "Only the requester or HR can delete" };
    }

    if (!isHr && existing.status === "APPROVED") {
      return {
        ok: false,
        error: "Approved leave cannot be deleted. Ask HR to cancel it first.",
      };
    }

    await db.leaveRequest.delete({ where: { id: leaveId } });
    revalidateModule("leave", [`/dashboard/leave`]);
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to delete leave" };
  }
}
