import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import {
  getMyEmployeeIdForCompany,
  workDateInKarachi,
} from "@/lib/task-submit";
import { parseBody, serverError } from "@/lib/validate";
import { taskSubmitSchema } from "@/lib/validators";
import { employeeTenantWhere } from "@/lib/tenant";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { id: taskId } = await params;
    const parsed = await parseBody(req, taskSubmitSchema);
    if (!parsed.ok) return parsed.error;

    const meId = await getMyEmployeeIdForCompany(
      tenant.userId,
      tenant.companyId
    );
    if (!meId) {
      return apiError("No employee profile linked", 400, "VALIDATION");
    }

    const task = await db.task.findFirst({
      where: {
        id: taskId,
        assigneeId: meId,
        assignee: employeeTenantWhere(tenant.companyId),
      },
    });
    if (!task) return apiError("Task not found", 404, "NOT_FOUND");

    if (task.status === "DONE" || task.status === "CANCELLED") {
      return apiError("Cannot submit a completed or cancelled task", 400, "VALIDATION");
    }

    const notes = parsed.data.notes;
    const linkUrl = parsed.data.linkUrl || null;
    const workDate = workDateInKarachi();

    const existingPending = await db.taskSubmission.findFirst({
      where: { taskId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
    });

    let submission;
    if (existingPending) {
      submission = await db.taskSubmission.update({
        where: { id: existingPending.id },
        data: {
          notes,
          linkUrl,
          workDate,
          submittedById: meId,
        },
      });
    } else {
      // Also allow overwrite of latest CHANGES_REQUESTED by creating new PENDING
      submission = await db.taskSubmission.create({
        data: {
          companyId: tenant.companyId,
          taskId,
          submittedById: meId,
          workDate,
          notes,
          linkUrl,
          status: "PENDING",
        },
      });
    }

    await db.task.update({
      where: { id: taskId },
      data: { status: "REVIEW", completedAt: null },
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("tasks", [
      `/dashboard/tasks/${taskId}`,
      "/dashboard/tasks/daily",
    ]);

    return Response.json({ success: true, submission });
  } catch (err) {
    return serverError("tasks/submit", err, "Failed to submit work");
  }
}
