import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { employeeTenantWhere } from "@/lib/tenant";
import { resolveTaskAssignContext } from "@/lib/task-scope";
import { createAssignedTask } from "@/lib/task-create";
import { parseBody, serverError } from "@/lib/validate";
import { taskCreateSchema } from "@/lib/validators";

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

    if (!tenant.companyId) {
      return apiError("No company", 400, "VALIDATION");
    }

    const created = await createAssignedTask({
      userId: tenant.userId,
      companyId: tenant.companyId,
      role: tenant.role,
      assigneeId: body.assigneeId,
      title: body.title,
      description: body.description,
      dueDate: body.dueDate,
      priority: body.priority,
      category: body.category,
      assignedById: body.assignedById,
      tags: body.tags,
    });
    if (!created.ok) {
      const forbidden =
        /cannot assign|only assign|not in your company|Assigned By must/i.test(
          created.message
        );
      return apiError(
        created.message,
        forbidden ? 403 : 400,
        forbidden ? "FORBIDDEN" : "VALIDATION"
      );
    }

    return Response.json({ success: true, task: created.task });
  } catch (err) {
    return serverError("tasks", err, "Failed to create task");
  }
}
