import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import {
  canReviewTaskSubmission,
  getMyEmployeeIdForCompany,
} from "@/lib/task-submit";
import { parseBody, serverError } from "@/lib/validate";
import { taskSubmissionReviewSchema } from "@/lib/validators";
import { employeeTenantWhere } from "@/lib/tenant";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const { id: submissionId } = await params;
    const parsed = await parseBody(req, taskSubmissionReviewSchema);
    if (!parsed.ok) return parsed.error;

    const submission = await db.taskSubmission.findFirst({
      where: {
        id: submissionId,
        companyId: tenant.companyId,
        task: {
          OR: [
            { assignee: employeeTenantWhere(tenant.companyId) },
            { assigner: employeeTenantWhere(tenant.companyId) },
          ],
        },
      },
      include: {
        task: { select: { id: true, assignedById: true, assigneeId: true } },
      },
    });
    if (!submission) return apiError("Submission not found", 404, "NOT_FOUND");
    if (submission.status !== "PENDING") {
      return apiError("This submission was already reviewed", 400, "VALIDATION");
    }

    if (!(await canReviewTaskSubmission(tenant, submission.task))) {
      return apiError("You cannot review this submission", 403, "FORBIDDEN");
    }

    const reviewerId = await getMyEmployeeIdForCompany(
      tenant.userId,
      tenant.companyId
    );

    const action = parsed.data.action;
    const reviewNote = parsed.data.reviewNote?.trim() || null;

    if (action === "ACCEPT") {
      await db.$transaction([
        db.taskSubmission.update({
          where: { id: submissionId },
          data: {
            status: "ACCEPTED",
            reviewedById: reviewerId,
            reviewedAt: new Date(),
            reviewNote,
          },
        }),
        db.task.update({
          where: { id: submission.taskId },
          data: { status: "DONE", completedAt: new Date() },
        }),
      ]);
    } else {
      await db.$transaction([
        db.taskSubmission.update({
          where: { id: submissionId },
          data: {
            status: "CHANGES_REQUESTED",
            reviewedById: reviewerId,
            reviewedAt: new Date(),
            reviewNote: reviewNote || "Please revise and resubmit",
          },
        }),
        db.task.update({
          where: { id: submission.taskId },
          data: { status: "IN_PROGRESS", completedAt: null },
        }),
      ]);
    }

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("tasks", [
      `/dashboard/tasks/${submission.taskId}`,
      "/dashboard/tasks/daily",
    ]);

    return Response.json({ success: true, action });
  } catch (err) {
    return serverError("tasks/review", err, "Failed to review submission");
  }
}
