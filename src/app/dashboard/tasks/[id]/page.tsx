import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { formatDate, formatDateTime, getStatusColor, cn } from "@/lib/utils";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { TaskStatusActions } from "@/components/tasks/TaskStatusActions";
import { requirePageTenant, employeeTenantWhere } from "@/lib/tenant";
import { resolveTaskAssignContext } from "@/lib/task-scope";
import { canReviewTaskSubmission } from "@/lib/task-submit";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const ctx = await resolveTaskAssignContext(tenant);

  const task = await db.task.findFirst({
    where: {
      id,
      OR: [
        { assignee: employeeTenantWhere(tenant.companyId) },
        { assigner: employeeTenantWhere(tenant.companyId) },
      ],
    },
    include: {
      assignee: { include: { department: true, position: true } },
      assigner: { select: { id: true, firstName: true, lastName: true } },
      comments: { orderBy: { createdAt: "asc" } },
      submissions: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });

  if (!task) notFound();

  const isAssignee = ctx.myEmployeeId === task.assigneeId;
  const isManager =
    (await canReviewTaskSubmission(tenant, task)) ||
    ctx.scope === "COMPANY" ||
    ctx.scope === "TEAM";

  const latest = task.submissions[0]
    ? {
        id: task.submissions[0].id,
        notes: task.submissions[0].notes,
        linkUrl: task.submissions[0].linkUrl,
        status: task.submissions[0].status,
        reviewNote: task.submissions[0].reviewNote,
        createdAt: task.submissions[0].createdAt,
      }
    : null;

  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < new Date() &&
    task.status !== "DONE";
  const priorityColors: Record<string, string> = {
    CRITICAL: "bg-red-100 text-red-700",
    HIGH: "bg-orange-100 text-orange-700",
    MEDIUM: "bg-yellow-100 text-yellow-700",
    LOW: "bg-green-100 text-green-700",
  };

  const accepted = latest?.status === "ACCEPTED" || task.status === "DONE";

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/tasks"
          className="p-2 hover:bg-slate-100 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800">{task.title}</h1>
          <p className="text-sm text-slate-500">Task · {task.category}</p>
        </div>
      </div>

      <div
        className={cn(
          "bg-white rounded-2xl border p-5 relative",
          accepted ? "border-sky-300 shadow-sm shadow-sky-100" : "border-slate-200"
        )}
      >
        {accepted && (
          <div className="absolute top-4 right-4 h-10 w-10 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-md">
            <CheckCircle2 className="h-6 w-6" />
          </div>
        )}
        <div className="flex flex-wrap gap-2 mb-4">
          <span
            className={`text-xs px-2.5 py-1 rounded-full font-semibold ${priorityColors[task.priority] ?? "bg-gray-100 text-gray-600"}`}
          >
            {task.priority}
          </span>
          <span
            className={`text-xs px-2.5 py-1 rounded-full font-semibold ${getStatusColor(task.status)}`}
          >
            {task.status.replace("_", " ")}
          </span>
          {isOverdue && (
            <span className="text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-700 font-semibold">
              OVERDUE
            </span>
          )}
        </div>

        {task.description && (
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap mb-5">
            {task.description}
          </p>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Assigned To</p>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center text-xs font-bold text-blue-700">
                {task.assignee.firstName[0]}
                {task.assignee.lastName[0]}
              </div>
              <span className="text-sm font-medium text-slate-800">
                {task.assignee.firstName} {task.assignee.lastName}
              </span>
            </div>
            <p className="text-xs text-slate-500 ml-8">
              {task.assignee.department.name}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Assigned By</p>
            <p className="text-sm font-medium text-slate-800">
              {task.assigner.firstName} {task.assigner.lastName}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Due Date</p>
            <p
              className={`text-sm font-medium ${isOverdue ? "text-red-600" : "text-slate-800"}`}
            >
              {task.dueDate ? formatDate(task.dueDate) : "No deadline"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Created</p>
            <p className="text-sm text-slate-700">{formatDate(task.createdAt)}</p>
          </div>
        </div>

        {task.tags && (
          <div className="flex flex-wrap gap-1.5 mt-4 pt-4 border-t border-slate-100">
            {task.tags.split(",").map((tag) => (
              <span
                key={tag}
                className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full"
              >
                {tag.trim()}
              </span>
            ))}
          </div>
        )}
      </div>

      <TaskStatusActions
        task={{ id: task.id, status: task.status }}
        isAssignee={!!isAssignee}
        isManager={!!isManager}
        canSubmitForAssignee={ctx.scope === "COMPANY" && !isAssignee}
        latestSubmission={latest}
      />

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800 text-sm">
            Activity & Comments ({task.comments.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          <div className="px-5 py-3 bg-slate-50 text-xs text-slate-500">
            Task created on {formatDateTime(task.createdAt)}
          </div>
          {task.comments.map((c) => (
            <div key={c.id} className="px-5 py-4">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-[10px] font-bold text-white">
                  U
                </div>
                <span className="text-xs text-slate-500">
                  {formatDateTime(c.createdAt)}
                </span>
              </div>
              <p className="text-sm text-slate-700 ml-8 leading-relaxed">
                {c.content}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
