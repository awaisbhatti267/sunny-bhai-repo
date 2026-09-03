import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { assertEmployeeInTenant, employeeTenantWhere } from "@/lib/tenant";
import {
  canAssignTo,
  resolveTaskAssignContext,
} from "@/lib/task-scope";
import { parseBody, serverError } from "@/lib/validate";
import { taskCreateSchema } from "@/lib/validators";
import { revalidateModule } from "@/lib/revalidate";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const ctx = await resolveTaskAssignContext(tenant);

  const tasks = await db.task.findMany({
    where:
      ctx.scope === "COMPANY"
        ? {
            OR: [
              { assignee: employeeTenantWhere(tenant.companyId) },
              { assigner: employeeTenantWhere(tenant.companyId) },
            ],
          }
        : ctx.scope === "TEAM" && ctx.myEmployeeId
          ? {
              OR: [
                { assigneeId: { in: ctx.assignableIds } },
                { assignedById: ctx.myEmployeeId },
              ],
            }
          : ctx.myEmployeeId
            ? {
                OR: [
                  { assigneeId: ctx.myEmployeeId },
                  { assignedById: ctx.myEmployeeId },
                ],
              }
            : { id: "__none__" },
    include: {
      assignee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          avatar: true,
          empCode: true,
        },
      },
      assigner: {
        select: { id: true, firstName: true, lastName: true },
      },
      _count: { select: { comments: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return Response.json(tasks);
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, taskCreateSchema);
    if (!parsed.ok) return parsed.error;
    const body = parsed.data;

    const ctx = await resolveTaskAssignContext(tenant);
    const assignedById = body.assignedById || ctx.myEmployeeId;
    if (!assignedById) {
      return apiError(
        "No employee profile linked to assign tasks",
        400,
        "VALIDATION"
      );
    }

    if (!canAssignTo(ctx, body.assigneeId)) {
      return apiError(
        ctx.scope === "TEAM" && !ctx.assignableIds.includes(body.assigneeId)
          ? "You can only assign tasks to yourself or your direct reports"
          : ctx.assignableIds.length <= 1
            ? "You can only assign tasks to yourself"
            : "Assignee not allowed",
        403,
        "FORBIDDEN"
      );
    }

    if (!(await assertEmployeeInTenant(body.assigneeId, tenant.companyId))) {
      return apiError("Assignee not in your company", 403, "FORBIDDEN");
    }
    if (!(await assertEmployeeInTenant(assignedById, tenant.companyId))) {
      return apiError("Assigner not in your company", 403, "FORBIDDEN");
    }

    // Team leads / employees: Assigned By must be themselves
    if (
      ctx.scope !== "COMPANY" &&
      ctx.myEmployeeId &&
      assignedById !== ctx.myEmployeeId
    ) {
      return apiError(
        "Assigned By must be your own employee profile",
        403,
        "FORBIDDEN"
      );
    }

    const task = await db.task.create({
      data: {
        title: body.title,
        description: body.description || null,
        assigneeId: body.assigneeId,
        assignedById,
        companyId: tenant.companyId,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        priority: body.priority || "MEDIUM",
        category: body.category || "GENERAL",
        tags: body.tags || null,
        status: "TODO",
      },
    });
    revalidateModule("tasks");

    return Response.json({ success: true, task });
  } catch (err) {
    return serverError("tasks", err, "Failed to create task");
  }
}
