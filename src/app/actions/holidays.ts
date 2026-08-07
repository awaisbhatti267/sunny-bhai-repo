"use server";

import { db } from "@/lib/db";
import { HR_ROLES } from "@/lib/rbac";
import {
  requireActionRoles,
  requireActionTenant,
  type ActionResult,
} from "@/lib/action-auth";
import { revalidateModule } from "@/lib/revalidate";
import { companyTenantWhere } from "@/lib/tenant";

export async function createHolidayAction(input: {
  name: string;
  date: string;
  isRecurring?: boolean;
}): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  const roleErr = requireActionRoles(tenant, HR_ROLES);
  if (roleErr) return { ok: false, error: roleErr };

  if (!input.name || !input.date) {
    return { ok: false, error: "Name and date required" };
  }

  try {
    await db.holiday.create({
      data: {
        companyId: tenant.companyId,
        name: input.name,
        date: new Date(input.date),
        isRecurring: !!input.isRecurring,
      },
    });
    revalidateModule("holidays");
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to create holiday (date may already exist)" };
  }
}

export async function deleteHolidayAction(id: string): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  const roleErr = requireActionRoles(tenant, HR_ROLES);
  if (roleErr) return { ok: false, error: roleErr };

  try {
    const existing = await db.holiday.findFirst({
      where: { id, ...companyTenantWhere(tenant.companyId) },
    });
    if (!existing) return { ok: false, error: "Holiday not found" };
    await db.holiday.delete({ where: { id } });
    revalidateModule("holidays");
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to delete holiday" };
  }
}
