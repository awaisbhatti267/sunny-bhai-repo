"use server";

import { db } from "@/lib/db";
import { HR_ROLES } from "@/lib/rbac";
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

  const roleErr = requireActionRoles(tenant, HR_ROLES);
  if (roleErr) return { ok: false, error: roleErr };

  try {
    const existing = await db.ticket.findFirst({
      where: { id: ticketId, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return { ok: false, error: "Ticket not found" };

    await db.ticket.update({
      where: { id: ticketId },
      data: {
        status: status || undefined,
        resolution: resolution || undefined,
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
