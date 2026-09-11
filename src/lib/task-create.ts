import { db } from "@/lib/db";
import { assertEmployeeInTenant } from "@/lib/tenant";
import { revalidateModule } from "@/lib/revalidate";
import {
  canAssignTo,
  resolveTaskAssignContext,
} from "@/lib/task-scope";

export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const TASK_CATEGORIES = [
  "GENERAL",
  "HR",
  "FINANCE",
  "IT",
  "OPERATIONS",
] as const;

export type CreateAssignedTaskInput = {
  userId: string;
  companyId: string;
  role: string;
  assigneeId: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  priority?: string;
  category?: string;
  tags?: string | null;
  assignedById?: string | null;
};

export type CreateAssignedTaskResult =
  | {
      ok: true;
      task: {
        id: string;
        title: string;
        status: string;
        priority: string;
        dueDate: Date | null;
        assigneeId: string;
        assignedById: string;
      };
    }
  | { ok: false; message: string };

/**
 * Same create path as POST /api/tasks — chatbot and dashboard must persist identically.
 */
export async function createAssignedTask(
  input: CreateAssignedTaskInput
): Promise<CreateAssignedTaskResult> {
  const title = input.title.trim().slice(0, 200);
  if (title.length < 3) {
    return { ok: false, message: "Task title is too short." };
  }

  const priority = (input.priority || "MEDIUM").toUpperCase();
  if (!TASK_PRIORITIES.includes(priority as (typeof TASK_PRIORITIES)[number])) {
    return { ok: false, message: "Priority must be low, medium, high, or critical." };
  }
  const category = (input.category || "GENERAL").toUpperCase();
  const safeCategory = TASK_CATEGORIES.includes(
    category as (typeof TASK_CATEGORIES)[number]
  )
    ? category
    : "GENERAL";

  const ctx = await resolveTaskAssignContext({
    userId: input.userId,
    companyId: input.companyId,
    role: input.role,
  });
  const assignedById = input.assignedById || ctx.myEmployeeId;
  if (!assignedById) {
    return {
      ok: false,
      message: "No employee profile linked to assign tasks. Open your profile first.",
    };
  }

  if (!canAssignTo(ctx, input.assigneeId)) {
    return {
      ok: false,
      message:
        ctx.scope === "TEAM" && !ctx.assignableIds.includes(input.assigneeId)
          ? "You can only assign tasks to yourself or your direct reports."
          : ctx.assignableIds.length <= 1
            ? "You can only assign tasks to yourself."
            : "You cannot assign a task to that person.",
    };
  }

  if (!(await assertEmployeeInTenant(input.assigneeId, input.companyId))) {
    return { ok: false, message: "Assignee is not in your company." };
  }
  if (!(await assertEmployeeInTenant(assignedById, input.companyId))) {
    return { ok: false, message: "Assigner is not in your company." };
  }

  if (
    ctx.scope !== "COMPANY" &&
    ctx.myEmployeeId &&
    assignedById !== ctx.myEmployeeId
  ) {
    return { ok: false, message: "Assigned By must be your own employee profile." };
  }

  const task = await db.task.create({
    data: {
      title,
      description: input.description?.trim() || null,
      assigneeId: input.assigneeId,
      assignedById,
      companyId: input.companyId,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      priority,
      category: safeCategory,
      tags: input.tags || null,
      status: "TODO",
    },
    select: {
      id: true,
      title: true,
      status: true,
      priority: true,
      dueDate: true,
      assigneeId: true,
      assignedById: true,
    },
  });
  revalidateModule("tasks");
  return { ok: true, task };
}
