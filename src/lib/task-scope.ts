import { db } from "@/lib/db";
import { TASK_MANAGER_ROLES } from "@/lib/rbac";
import type { TenantContext } from "@/lib/tenant";
import { employeeTenantWhere } from "@/lib/tenant";

export type TaskAssignScope = "COMPANY" | "TEAM" | "SELF";

/** Detect Team Leader / Project Manager from position title (case-insensitive). */
export function isTeamLeadOrProjectManagerTitle(
  title: string | null | undefined
): boolean {
  const t = (title || "")
    .toLowerCase()
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t) return false;
  if (t.includes("team leader") || t.includes("team lead")) return true;
  if (t.includes("project manager")) return true;
  // Common short forms
  if (t === "pm" || t.startsWith("pm ") || t.endsWith(" pm")) return true;
  if (t === "tl" || t.startsWith("tl ") || t.endsWith(" tl")) return true;
  return false;
}

export type TaskAssignContext = {
  scope: TaskAssignScope;
  myEmployeeId: string | null;
  /** Employees this user may put in Assign To (includes self when present). */
  assignableIds: string[];
  isTeamLeadOrPm: boolean;
  positionTitle: string | null;
};

/**
 * Resolve who the current user can assign tasks to.
 * - SUPER_ADMIN / HR_MANAGER / DEPT_HEAD → company-wide
 * - New role `HR` → NOT company-wide (self / team like employee or PM by title)
 * - Employee with Team Leader / Project Manager title → self + direct reports
 * - Other employees → self only
 */
export async function resolveTaskAssignContext(
  tenant: TenantContext & { companyId: string }
): Promise<TaskAssignContext> {
  const me = await db.employee.findFirst({
    where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
    select: {
      id: true,
      position: { select: { title: true } },
    },
  });

  if (
    TASK_MANAGER_ROLES.includes(
      tenant.role as (typeof TASK_MANAGER_ROLES)[number]
    )
  ) {
    const all = await db.employee.findMany({
      where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
      select: { id: true },
    });
    return {
      scope: "COMPANY",
      myEmployeeId: me?.id ?? null,
      assignableIds: all.map((e) => e.id),
      isTeamLeadOrPm: false,
      positionTitle: me?.position?.title ?? null,
    };
  }

  if (!me) {
    return {
      scope: "SELF",
      myEmployeeId: null,
      assignableIds: [],
      isTeamLeadOrPm: false,
      positionTitle: null,
    };
  }

  const title = me.position?.title ?? null;
  const isLead = isTeamLeadOrProjectManagerTitle(title);

  if (isLead) {
    const reports = await db.employee.findMany({
      where: {
        status: "ACTIVE",
        managerId: me.id,
        ...employeeTenantWhere(tenant.companyId),
      },
      select: { id: true },
    });
    const ids = new Set<string>([me.id, ...reports.map((r) => r.id)]);
    return {
      scope: "TEAM",
      myEmployeeId: me.id,
      assignableIds: Array.from(ids),
      isTeamLeadOrPm: true,
      positionTitle: title,
    };
  }

  return {
    scope: "SELF",
    myEmployeeId: me.id,
    assignableIds: [me.id],
    isTeamLeadOrPm: false,
    positionTitle: title,
  };
}

/** True if assigneeId is allowed for this assign context. */
export function canAssignTo(
  ctx: TaskAssignContext,
  assigneeId: string
): boolean {
  return ctx.assignableIds.includes(assigneeId);
}
