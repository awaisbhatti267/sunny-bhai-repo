import { db } from "@/lib/db";
import {
  apiError,
  requireRoles,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { TASK_MANAGER_ROLES } from "@/lib/rbac";
import { assertEmployeeInTenant, employeeTenantWhere } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { taskCreateSchema } from "@/lib/validators";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const me = await db.employee.findFirst({
    where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
    select: { id: true },
  });

  const isManager = TASK_MANAGER_ROLES.includes(
    tenant.role as (typeof TASK_MANAGER_ROLES)[number]
  );

  const tasks = await db.task.findMany({
    where: isManager
      ? {
          OR: [
            { assignee: employeeTenantWhere(tenant.companyId) },
            { assigner: employeeTenantWhere(tenant.companyId) },
          ],
        }
      : me
        ? {
            OR: [{ assigneeId: me.id }, { assignedById: me.id }],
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

    const me = await db.employee.findFirst({
      where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
      select: { id: true },
    });

    const assignedById = body.assignedById || me?.id;
    if (!assignedById) {
      return apiError(
        "No employee profile linked to assign tasks",
        400,
        "VALIDATION"
      );
    }

    // Non-managers may only create tasks assigned to themselves
    const selfErr = await requireSelfOrRoles(
      tenant,
      body.assigneeId,
      TASK_MANAGER_ROLES
    );
    if (selfErr) return selfErr;

    if (!(await assertEmployeeInTenant(body.assigneeId, tenant.companyId))) {
      return apiError("Assignee not in your company", 403, "FORBIDDEN");
    }
    if (!(await assertEmployeeInTenant(assignedById, tenant.companyId))) {
      return apiError("Assigner not in your company", 403, "FORBIDDEN");
    }

    const task = await db.task.create({
      data: {
        title: body.title,
        description: body.description || null,
        assigneeId: body.assigneeId,
        assignedById,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        priority: body.priority || "MEDIUM",
        category: body.category || "GENERAL",
        tags: body.tags || null,
        status: "TODO",
      },
    });

    return Response.json({ success: true, task });
  } catch (err) {
    return serverError("tasks", err, "Failed to create task");
  }
}
