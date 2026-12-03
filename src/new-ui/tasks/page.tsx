import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageTenant, getMyEmployeeId, isEmployeeRole } from "@/lib/tenant";
import { resolveTaskAssignContext } from "@/lib/task-scope";
import { Plus, ChevronLeft, ChevronRight, MessageSquare } from "lucide-react";

type Task = {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  dueDate: Date | null;
};

/* ─── Priority badge ─── */
function PriorityBadge({ priority }: { priority: string }) {
  const map: Record<string, string> = {
    HIGH:   "border border-red-400 text-red-500",
    MEDIUM: "border border-[#FFB900] text-[#FFB900]",
    LOW:    "border border-green-500 text-green-600",
    URGENT: "border border-red-600 text-red-600",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full ${map[priority] ?? "border border-gray-300 text-gray-500"}`}>
      {priority.charAt(0) + priority.slice(1).toLowerCase()}
    </span>
  );
}

/* ─── Status action button ─── */
function StatusButton({ status, taskId }: { status: string; taskId: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    TODO:        { label: "In Progress →",  cls: "bg-blue-500 text-white hover:bg-blue-600" },
    IN_PROGRESS: { label: "In Review →",    cls: "bg-[#FFB900] text-white hover:bg-[#CC9400]" },
    REVIEW:      { label: "View Comment",   cls: "bg-purple-500 text-white hover:bg-purple-600" },
    DONE:        { label: "View Comment",   cls: "bg-green-600 text-white hover:bg-green-700" },
  };
  const s = map[status] ?? map.TODO;
  return (
    <Link href={`/dashboard/tasks/${taskId}`} className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${s.cls}`}>
      {status === "DONE" || status === "REVIEW" ? <MessageSquare className="w-3 h-3" /> : null}
      {s.label}
    </Link>
  );
}

/* ─── Column colors ─── */
const COL_CONFIG: Record<string, { label: string; dotColor: string; bg: string }> = {
  TODO:        { label: "To Do",       dotColor: "bg-blue-500",   bg: "bg-blue-50/60" },
  IN_PROGRESS: { label: "In Progress", dotColor: "bg-[#FFB900]",  bg: "bg-amber-50/60" },
  REVIEW:      { label: "In Review",   dotColor: "bg-purple-500", bg: "bg-purple-50/60" },
  DONE:        { label: "Done",        dotColor: "bg-green-500",  bg: "bg-green-50/60" },
};

/* ─── Main page ─── */
async function TasksPageContent() {
  const tenant = await requirePageTenant();
  const ctx    = await resolveTaskAssignContext(tenant);
  const myId   = ctx.myEmployeeId;

  const tasks = myId
    ? await db.task.findMany({
        where: {
          OR: [{ assigneeId: myId }, { assignedById: myId }],
        },
        select: {
          id: true, title: true, description: true,
          priority: true, status: true, dueDate: true,
        },
        orderBy: { createdAt: "desc" },
        take: 80,
      })
    : [];

  /* Group by status */
  const cols: Record<string, Task[]> = { TODO: [], IN_PROGRESS: [], REVIEW: [], DONE: [] };
  tasks.forEach((t) => {
    const key = t.status in cols ? t.status : "TODO";
    cols[key].push(t);
  });

  const overdue  = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "DONE").length;
  const inProg   = cols.IN_PROGRESS.length;
  const now      = new Date();
  const monthLabel = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Tasks Board</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            Your tasks · {tasks.length} tasks · {overdue} overdue · {inProg} in progress
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Month nav */}
          <div className="flex items-center gap-1 border border-gray-200 rounded-lg px-3 py-1.5">
            <button className="text-gray-400 hover:text-gray-600"><ChevronLeft className="w-4 h-4" /></button>
            <span className="text-sm text-gray-700 font-medium px-2">{monthLabel}</span>
            <button className="text-gray-400 hover:text-gray-600"><ChevronRight className="w-4 h-4" /></button>
          </div>
          <Link
            href="/dashboard/tasks/new"
            className="flex items-center gap-2 bg-[#D10056] hover:bg-[#b0004a] text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" /> New Task
          </Link>
        </div>
      </div>

      {/* ── Summary stat cards ── */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Pending",     value: cols.TODO.length },
          { label: "In Progress", value: cols.IN_PROGRESS.length },
          { label: "Completed",   value: cols.DONE.length },
          { label: "Overdue",     value: overdue },
        ].map((s) => (
          <div key={s.label} className="bg-white border border-gray-100 rounded-xl p-4">
            <p className="text-xs text-gray-400 mb-1">{s.label}</p>
            <p className="text-2xl font-bold text-gray-900">{s.value}</p>
          </div>
        ))}
      </div>

      {/* ── Kanban columns ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(COL_CONFIG).map(([status, cfg]) => (
          <div key={status}>
            {/* Column header */}
            <div className={`flex items-center justify-between px-3 py-2 rounded-t-xl ${cfg.bg} border border-gray-100`}>
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${cfg.dotColor}`} />
                <span className="text-sm font-semibold text-gray-700">{cfg.label}</span>
              </div>
              <span className="text-xs text-gray-400 font-medium">{cols[status].length}</span>
            </div>

            {/* Cards */}
            <div className="space-y-3 mt-1">
              {cols[status].length === 0 ? (
                <div className="bg-white border border-gray-100 rounded-xl p-4 text-center text-xs text-gray-300">
                  No tasks
                </div>
              ) : (
                cols[status].map((task) => {
                  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "DONE";
                  return (
                    <div key={task.id} className={`bg-white border rounded-xl p-4 ${cfg.bg}`} style={{ borderColor: "#e5e7eb" }}>
                      <PriorityBadge priority={task.priority} />
                      <h3 className="text-sm font-semibold text-gray-900 mt-2 mb-1 leading-snug">{task.title}</h3>
                      {task.description && (
                        <p className="text-xs text-gray-400 leading-snug line-clamp-2 mb-2">{task.description}</p>
                      )}
                      {task.dueDate && (
                        <p className={`text-xs mb-3 ${isOverdue ? "text-red-500 font-medium" : "text-gray-400"}`}>
                          {isOverdue ? "Overdue · " : "Due "}
                          {new Date(task.dueDate).toLocaleDateString("en-US", { day: "numeric", month: "short" })}
                        </p>
                      )}
                      <StatusButton status={task.status} taskId={task.id} />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function NewTasksPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <TasksPageContent />
    </Suspense>
  );
}
