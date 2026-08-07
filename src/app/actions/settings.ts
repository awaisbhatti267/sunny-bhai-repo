"use server";

import { db } from "@/lib/db";
import { HR_ROLES } from "@/lib/rbac";
import {
  requireActionRoles,
  requireActionTenant,
  type ActionResult,
} from "@/lib/action-auth";
import { revalidateModule } from "@/lib/revalidate";

export async function createDepartmentAction(input: {
  name: string;
  code: string;
  description?: string;
}): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  const roleErr = requireActionRoles(tenant, HR_ROLES);
  if (roleErr) return { ok: false, error: roleErr };

  if (!input.name || !input.code) {
    return { ok: false, error: "Name and code required" };
  }

  try {
    await db.department.create({
      data: {
        name: input.name,
        code: input.code,
        description: input.description || null,
        companyId: tenant.companyId,
      },
    });
    revalidateModule("settings");
    return { ok: true };
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message.includes("Unique")
        ? "Department code already exists"
        : "Failed";
    return { ok: false, error: msg };
  }
}

export async function deleteDepartmentAction(id: string): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  const roleErr = requireActionRoles(tenant, HR_ROLES);
  if (roleErr) return { ok: false, error: roleErr };

  try {
    const result = await db.department.deleteMany({
      where: { id, companyId: tenant.companyId },
    });
    if (result.count === 0) return { ok: false, error: "Department not found" };
    revalidateModule("settings");
    return { ok: true };
  } catch {
    return { ok: false, error: "Cannot delete department with employees" };
  }
}
