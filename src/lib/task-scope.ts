import { db } from "@/lib/db";
import { TASK_ASSIGN_ALL_ROLES, TASK_MANAGER_ROLES } from "@/lib/rbac";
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
  /** What tasks appear on the board / list. */
  scope: TaskAssignScope;
  myEmployeeId: string | null;
  /** Employees this user may put in Assign To (includes self when present). */
  assignableIds: string[];
  isTeamLeadOrPm: boolean;
  positionTitle: string | null;
};

/**
 * Resolve task board visibility + who can be assigned.
 *
 * View (scope):
 * - SUPER_ADMIN → company-wide board
 * - Project Manager / Team Leader (position) → self + direct reports (+ assigned by me)
 * - Everyone else (incl. HR / HR_MANAGER / DEPT_HEAD) → self + tasks they assigned
 *
 * Assign (assignableIds):
 * - SUPER_ADMIN / HR_MANAGER / DEPT_HEAD → any active employee
 * - Project Manager / Team Leader → self + direct reports
 * - Others → self only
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

  const title = me?.position?.title ?? null;
  const isLead = isTeamLeadOrProjectManagerTitle(title);
  const canViewCompany = TASK_MANAGER_ROLES.includes(
    tenant.role as (typeof TASK_MANAGER_ROLES)[number]
  );
  const canAssignAll = TASK_ASSIGN_ALL_ROLES.includes(
    tenant.role as (typeof TASK_ASSIGN_ALL_ROLES)[number]
  );

  const allActive = async () => {
    const rows = await db.employee.findMany({
      where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
      select: { id: true },
    });
    return rows.map((e) => e.id);
  };

  const teamIds = async (managerId: string) => {
    const reports = await db.employee.findMany({
      where: {
        status: "ACTIVE",
        managerId,
        ...employeeTenantWhere(tenant.companyId),
      },
      select: { id: true },
    });
    return Array.from(new Set<string>([managerId, ...reports.map((r) => r.id)]));
  };

  // --- Board visibility ---
  if (canViewCompany) {
    return {
      scope: "COMPANY",
      myEmployeeId: me?.id ?? null,
      assignableIds: await allActive(),
      isTeamLeadOrPm: isLead,
      positionTitle: title,
    };
  }

  if (!me) {
    return {
      scope: "SELF",
      myEmployeeId: null,
      assignableIds: canAssignAll ? await allActive() : [],
      isTeamLeadOrPm: false,
      positionTitle: null,
    };
  }

  if (isLead) {
    const ids = await teamIds(me.id);
    return {
      scope: "TEAM",
      myEmployeeId: me.id,
      // HR Manager who is also PM still assigns company-wide if role allows
      assignableIds: canAssignAll ? await allActive() : ids,
      isTeamLeadOrPm: true,
      positionTitle: title,
    };
  }

  // HR Manager / Dept. Head: assign anyone, but board = own + assigned-by-me only
  return {
    scope: "SELF",
    myEmployeeId: me.id,
    assignableIds: canAssignAll ? await allActive() : [me.id],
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
