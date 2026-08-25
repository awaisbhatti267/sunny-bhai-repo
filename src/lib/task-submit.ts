import { db } from "@/lib/db";
import type { TenantContext } from "@/lib/tenant";
import { resolveTaskAssignContext } from "@/lib/task-scope";

/** Calendar date YYYY-MM-DD in Asia/Karachi as UTC midnight Date for Prisma. */
export function workDateInKarachi(from: Date = new Date()): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(from);
  return new Date(`${ymd}T00:00:00.000Z`);
}

export function parseWorkDateParam(value: string | null): Date {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00.000Z`);
  }
  return workDateInKarachi();
}

export function formatWorkDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Can this tenant review submissions (not a plain self-only employee). */
export async function canAccessDailyCards(
  tenant: TenantContext & { companyId: string }
): Promise<boolean> {
  const ctx = await resolveTaskAssignContext(tenant);
  return ctx.scope === "COMPANY" || ctx.scope === "TEAM";
}

/**
 * Can review a specific task's submission:
 * - COMPANY scope (Admin/HR/Dept Head), or
 * - task.assigner is me, or
 * - TEAM scope and assignee is in my assignable set (reports + self)
 */
export async function canReviewTaskSubmission(
  tenant: TenantContext & { companyId: string },
  task: { assignedById: string; assigneeId: string }
): Promise<boolean> {
  const ctx = await resolveTaskAssignContext(tenant);
  if (ctx.scope === "COMPANY") return true;
  if (ctx.myEmployeeId && task.assignedById === ctx.myEmployeeId) return true;
  if (
    ctx.scope === "TEAM" &&
    ctx.assignableIds.includes(task.assigneeId)
  ) {
    return true;
  }
  return false;
}

export async function getMyEmployeeIdForCompany(
  userId: string,
  companyId: string
): Promise<string | null> {
  const me = await db.employee.findFirst({
    where: { userId, user: { companyId } },
    select: { id: true },
  });
  return me?.id ?? null;
}
