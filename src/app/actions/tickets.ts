"use server";

import { db } from "@/lib/db";
import { HR_ROLES, hasAnyRole } from "@/lib/rbac";
import {
  requireActionRoles,
  requireActionTenant,
  type ActionResult,
} from "@/lib/action-auth";
import { revalidateModule } from "@/lib/revalidate";
import { viaEmployee } from "@/lib/tenant";

export async function updateTicketStatusAction(
  ticketId: string,
  status: string,
  resolution?: string
): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  try {
    const existing = await db.ticket.findFirst({
      where: { id: ticketId, ...viaEmployee(tenant.companyId) },
      include: { employee: { select: { userId: true } } },
    });
    if (!existing) return { ok: false, error: "Ticket not found" };

    const isHr = hasAnyRole(tenant.role, HR_ROLES);
    const isOwner = existing.employee.userId === tenant.userId;

    // Employees may only close their own open/in-progress/resolved tickets
    if (!isHr) {
      if (!isOwner) {
        return { ok: false, error: "Forbidden — you can only close your own tickets" };
      }
      if (status !== "CLOSED") {
        return {
          ok: false,
          error: "You can only close your own ticket. Status updates are for HR.",
        };
      }
      if (existing.status === "CLOSED") {
        return { ok: false, error: "Ticket is already closed" };
      }
    } else {
      const roleErr = requireActionRoles(tenant, HR_ROLES);
      if (roleErr) return { ok: false, error: roleErr };
    }

    await db.ticket.update({
      where: { id: ticketId },
      data: {
        status: status || undefined,
        resolution: isHr ? resolution || undefined : undefined,
        resolvedAt: status === "RESOLVED" ? new Date() : undefined,
      },
    });

    revalidateModule("tickets", [`/dashboard/helpdesk/${ticketId}`]);
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to update ticket" };
  }
}

export async function addTicketCommentAction(
  ticketId: string,
  content: string
): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  if (!content.trim()) return { ok: false, error: "Comment required" };

  try {
    const existing = await db.ticket.findFirst({
      where: { id: ticketId, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return { ok: false, error: "Ticket not found" };

    await db.ticketComment.create({
      data: { ticketId, authorId: tenant.userId, content: content.trim() },
    });

    revalidateModule("tickets", [`/dashboard/helpdesk/${ticketId}`]);
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to add comment" };
  }
}
