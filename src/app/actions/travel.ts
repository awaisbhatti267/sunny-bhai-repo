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

export async function updateTravelStatusAction(
  requestId: string,
  status: "APPROVED" | "REJECTED" | "CANCELLED" | "PENDING"
): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  const roleErr = requireActionRoles(tenant, APPROVER_ROLES);
  if (roleErr) return { ok: false, error: roleErr };

  try {
    const existing = await db.travelRequest.findFirst({
      where: { id: requestId, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return { ok: false, error: "Travel request not found" };

    await db.travelRequest.update({
      where: { id: requestId },
      data: {
        status,
        approvedById: tenant.userId,
        approvedAt: new Date(),
      },
    });

    revalidateModule("travel");
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to update travel request" };
  }
}
