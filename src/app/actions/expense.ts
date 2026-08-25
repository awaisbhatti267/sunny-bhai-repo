"use server";

import { db } from "@/lib/db";
import { APPROVER_ROLES, PAYROLL_ROLES } from "@/lib/rbac";
import {
  requireActionRoles,
  requireActionTenant,
  type ActionResult,
} from "@/lib/action-auth";
import { revalidateModule } from "@/lib/revalidate";
import { viaEmployee } from "@/lib/tenant";

export async function updateExpenseStatusAction(
  claimId: string,
  status: "APPROVED" | "REJECTED" | "PAID"
): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  try {
    const existing = await db.expenseClaim.findFirst({
      where: { id: claimId, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return { ok: false, error: "Claim not found" };

    if (status === "PAID") {
      const roleErr = requireActionRoles(tenant, PAYROLL_ROLES);
      if (roleErr) return { ok: false, error: roleErr };
    } else {
      const roleErr = requireActionRoles(tenant, [...APPROVER_ROLES, "FINANCE"]);
      if (roleErr) return { ok: false, error: roleErr };
    }

    await db.expenseClaim.update({
      where: { id: claimId },
      data: {
        status,
        approvedById: tenant.userId,
        approvedAt: new Date(),
        paidAt: status === "PAID" ? new Date() : undefined,
      },
    });

    revalidateModule("expense");
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to update expense" };
  }
}
