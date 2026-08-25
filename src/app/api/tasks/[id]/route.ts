import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { employeeTenantWhere } from "@/lib/tenant";
import { resolveTaskAssignContext } from "@/lib/task-scope";
import { parseBody, serverError } from "@/lib/validate";
import { taskCommentSchema, taskPatchSchema } from "@/lib/validators";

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

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { id } = await params;
  const task = await db.task.findFirst({
    where: {
      id,
      OR: [
        { assignee: employeeTenantWhere(tenant.companyId) },
        { assigner: employeeTenantWhere(tenant.companyId) },
      ],
    },
    include: {
      assignee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          avatar: true,
          empCode: true,
          department: { select: { name: true } },
        },
      },
      assigner: {
        select: { id: true, firstName: true, lastName: true },
      },
      comments: { orderBy: { createdAt: "asc" } },
      submissions: {
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
  });
  if (!task) return apiError("Not found", 404, "NOT_FOUND");
  return Response.json(task);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { id } = await params;
  try {
    const existing = await findTaskInTenant(id, tenant.companyId);
    if (!existing) return apiError("Not found", 404, "NOT_FOUND");

    const parsed = await parseBody(req, taskPatchSchema);
    if (!parsed.ok) return parsed.error;
    const { status, title, description, dueDate, priority } = parsed.data;

    if (status) {
      const ctx = await resolveTaskAssignContext(tenant);
      const isManager = ctx.scope === "COMPANY" || ctx.scope === "TEAM";
      const isAssignee = ctx.myEmployeeId === existing.assigneeId;
      if (
        !isManager &&
        isAssignee &&
        (status === "DONE" || status === "REVIEW")
      ) {
        return apiError(
          "Use Submit Work to send this task for review",
          403,
          "FORBIDDEN"
        );
      }
    }

    const task = await db.task.update({
      where: { id },
      data: {
        status: status || undefined,
        title: title || undefined,
        description: description || undefined,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        priority: priority || undefined,
        completedAt: status === "DONE" ? new Date() : undefined,
      },
    });
    return Response.json({ success: true, task });
  } catch (err) {
    return serverError("tasks/[id]", err, "Failed");
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { id } = await params;
  try {
    const existing = await findTaskInTenant(id, tenant.companyId);
    if (!existing) return apiError("Not found", 404, "NOT_FOUND");

    const parsed = await parseBody(req, taskCommentSchema);
    if (!parsed.ok) return parsed.error;
    const { content } = parsed.data;

    const comment = await db.taskComment.create({
      data: { taskId: id, authorId: tenant.userId, content },
    });
    return Response.json({ success: true, comment });
  } catch (err) {
    return serverError("tasks/[id]/comment", err, "Failed");
  }
}
