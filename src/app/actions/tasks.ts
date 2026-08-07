"use server";

import { db } from "@/lib/db";
import {
  requireActionTenant,
  type ActionResult,
} from "@/lib/action-auth";
import { revalidateModule } from "@/lib/revalidate";
import { employeeTenantWhere } from "@/lib/tenant";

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
