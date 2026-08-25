"use server";

import { db } from "@/lib/db";
import {
  requireActionTenant,
  type ActionResult,
} from "@/lib/action-auth";
import { revalidateModule } from "@/lib/revalidate";
import { employeeTenantWhere } from "@/lib/tenant";
import { resolveTaskAssignContext } from "@/lib/task-scope";

async function findTaskInTenant(id: string, companyId: string) {
  return db.task.findFirst({
    where: {
      id,
      OR: [
        { assignee: employeeTenantWhere(companyId) },
        { assigner: employeeTenantWhere(companyId) },
      ],
    },
  });
}

export async function updateTaskStatusAction(
  taskId: string,
  status: string
): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  try {
    const existing = await findTaskInTenant(taskId, tenant.companyId);
    if (!existing) return { ok: false, error: "Task not found" };

    const ctx = await resolveTaskAssignContext(tenant);
    const isManager = ctx.scope === "COMPANY" || ctx.scope === "TEAM";
    const isAssignee = ctx.myEmployeeId === existing.assigneeId;

    // Employees must use Submit Work — cannot jump to DONE/REVIEW via raw status
    if (!isManager && isAssignee) {
      if (status === "DONE" || status === "REVIEW") {
        return {
          ok: false,
          error: "Use Submit Work to send this task for review",
        };
      }
      if (status === "CANCELLED") {
        return { ok: false, error: "Only a manager can cancel this task" };
      }
    }

    // Non-managers who aren't assignee shouldn't change status
    if (!isManager && !isAssignee) {
      return { ok: false, error: "Not allowed" };
    }

    await db.task.update({
      where: { id: taskId },
      data: {
        status,
        completedAt: status === "DONE" ? new Date() : undefined,
      },
    });

    revalidateModule("tasks", [`/dashboard/tasks/${taskId}`]);
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to update task" };
  }
}

export async function addTaskCommentAction(
  taskId: string,
  content: string
): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  if (!content.trim()) return { ok: false, error: "Comment required" };

  try {
    const existing = await findTaskInTenant(taskId, tenant.companyId);
    if (!existing) return { ok: false, error: "Task not found" };

    await db.taskComment.create({
      data: {
        taskId,
        authorId: tenant.userId,
        content: content.trim(),
      },
    });

    revalidateModule("tasks", [`/dashboard/tasks/${taskId}`]);
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to add comment" };
  }
}
