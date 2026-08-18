"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import {
  Clock,
  MessageSquare,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
} from "lucide-react";
import { updateTaskStatusAction } from "@/app/actions/tasks";

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  category: string;
  dueDate: Date | null;
  createdAt: Date;
  completedAt: Date | null;
  assignee: {
    id: string;
    firstName: string;
    lastName: string;
    avatar: string | null;
  };
  assigner: { id: string; firstName: string; lastName: string };
  _count: { comments: number };
};

const COL_CONFIG: Record<
  string,
  {
    label: string;
    color: string;
    headerBg: string;
    headerText: string;
    border: string;
    icon: React.ReactNode;
  }
> = {
  TODO: {
    label: "To Do",
    color: "bg-slate-50",
    headerBg: "bg-slate-800",
    headerText: "text-white",
    border: "border-slate-200",
    icon: <Clock className="w-4 h-4" />,
  },
  IN_PROGRESS: {
    label: "In Progress",
    color: "bg-blue-50",
    headerBg: "bg-blue-600",
    headerText: "text-white",
    border: "border-blue-200",
    icon: <Loader2 className="w-4 h-4" />,
  },
  REVIEW: {
    label: "In Review",
    color: "bg-purple-50",
    headerBg: "bg-purple-600",
    headerText: "text-white",
    border: "border-purple-200",
    icon: <AlertCircle className="w-4 h-4" />,
  },
  DONE: {
    label: "Done",
    color: "bg-green-50",
    headerBg: "bg-green-600",
    headerText: "text-white",
    border: "border-green-200",
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
};

const PRIORITY_CONFIG: Record<string, { cls: string; dot: string }> = {
  CRITICAL: {
    cls: "bg-red-100 text-red-700 border-red-200",
    dot: "bg-red-500",
  },
  HIGH: {
    cls: "bg-orange-100 text-orange-700 border-orange-200",
    dot: "bg-orange-500",
  },
  MEDIUM: {
    cls: "bg-yellow-100 text-yellow-700 border-yellow-200",
    dot: "bg-yellow-500",
  },
  LOW: {
    cls: "bg-green-100 text-green-700 border-green-200",
    dot: "bg-green-500",
  },
};

const NEXT_STATUS: Record<string, string> = {
  TODO: "IN_PROGRESS",
  // IN_PROGRESS → open task detail to Submit Work (no one-click REVIEW/DONE)
};

function formatDue(d: Date | null): {
  text: string;
  overdue: boolean;
  today: boolean;
} {
  if (!d) return { text: "", overdue: false, today: false };
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(d);
  due.setHours(0, 0, 0, 0);
  const diff = Math.floor((due.getTime() - now.getTime()) / 86400000);
  if (diff < 0)
    return {
      text: `${Math.abs(diff)}d overdue`,
      overdue: true,
      today: false,
    };
  if (diff === 0) return { text: "Due today", overdue: false, today: true };
  if (diff === 1)
    return { text: "Due tomorrow", overdue: false, today: false };
  return {
    text: `Due ${due.toLocaleDateString("en-PK", { month: "short", day: "numeric" })}`,
    overdue: false,
    today: false,
  };
}

const TaskCard = memo(function TaskCard({
  task,
  onStatusChange,
}: {
  task: Task;
  onStatusChange: (id: string, status: string, error?: string) => void;
}) {
  const pCfg = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.MEDIUM;
  const due = formatDue(task.dueDate);
  const nextStatus = NEXT_STATUS[task.status];
  const [moving, setMoving] = useState(false);

  const move = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!nextStatus || moving) return;
    setMoving(true);
    try {
      const res = await updateTaskStatusAction(task.id, nextStatus);
      if (res.ok) onStatusChange(task.id, nextStatus);
      else onStatusChange(task.id, task.status, res.error);
    } finally {
      setMoving(false);
    }
  };

  return (
    <Link
      href={`/dashboard/tasks/${task.id}`}
      className="block bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-md hover:border-blue-300 transition-all group cursor-pointer"
    >
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${pCfg.dot}`} />
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${pCfg.cls}`}
          >
            {task.priority}
          </span>
        </div>
        <span className="text-xs text-slate-400 bg-slate-50 px-2 py-0.5 rounded-full">
          {task.category}
        </span>
      </div>

      <h3 className="text-sm font-semibold text-slate-800 group-hover:text-blue-700 transition-colors leading-snug mb-1">
        {task.title}
      </h3>
      {task.description && (
        <p className="text-xs text-slate-500 line-clamp-2 mb-3">
          {task.description}
        </p>
      )}

      {due.text && (
        <div
          className={`flex items-center gap-1 text-xs mb-3 ${
            due.overdue
              ? "text-red-600 font-semibold"
              : due.today
                ? "text-orange-600 font-semibold"
                : "text-slate-500"
          }`}
        >
          <Clock className="w-3 h-3" />
          {due.text}
        </div>
      )}

      <div className="flex items-center justify-between mt-auto pt-2 border-t border-slate-100">
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {task.assignee.firstName[0]}
            {task.assignee.lastName[0]}
          </div>
          <span className="text-xs text-slate-600">
            {task.assignee.firstName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {task._count.comments > 0 && (
            <div className="flex items-center gap-1 text-xs text-slate-400">
              <MessageSquare className="w-3 h-3" />
              {task._count.comments}
            </div>
          )}
          {task.status === "IN_PROGRESS" && (
            <span className="text-[10px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-lg px-2 py-1">
              Open → Submit
            </span>
          )}
          {task.status === "REVIEW" && (
            <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
              Submitted
            </span>
          )}
          {nextStatus && (
            <button
              onClick={move}
              disabled={moving}
              title={`Move to ${COL_CONFIG[nextStatus]?.label}`}
              className="flex items-center gap-1 text-xs bg-blue-50 text-blue-600 border border-blue-200 rounded-lg px-2 py-1 hover:bg-blue-600 hover:text-white transition-colors disabled:opacity-50"
            >
              {moving ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <ArrowRight className="w-3 h-3" />
              )}
              <span className="hidden group-hover:inline">
                {COL_CONFIG[nextStatus]?.label}
              </span>
            </button>
          )}
        </div>
      </div>
    </Link>
  );
});

export function KanbanBoard({
  columns,
}: {
  columns: Record<string, Task[]>;
}) {
  const [localCols, setLocalCols] = useState<Record<string, Task[]>>(columns);
  const [error, setError] = useState("");

  useEffect(() => {
    setLocalCols(columns);
  }, [columns]);

  const handleStatusChange = (
    taskId: string,
    newStatus: string,
    err?: string
  ) => {
    if (err) {
      setError(err);
      return;
    }
    setError("");
    setLocalCols((prev) => {
      const updated = { ...prev };
      let movedTask: Task | undefined;
      for (const col of Object.keys(updated)) {
        const idx = updated[col].findIndex((t) => t.id === taskId);
        if (idx !== -1) {
          movedTask = updated[col][idx];
          updated[col] = updated[col].filter((t) => t.id !== taskId);
          break;
        }
      }
      if (movedTask && updated[newStatus]) {
        updated[newStatus] = [
          { ...movedTask, status: newStatus },
          ...updated[newStatus],
        ];
      }
      return updated;
    });
  };

  return (
    <div className="space-y-3">
      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
          {error}
        </p>
      )}
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 pb-4">
      {Object.entries(COL_CONFIG).map(([colKey, cfg]) => {
        const tasks = localCols[colKey] ?? [];
        return (
          <div
            key={colKey}
            className={`flex flex-col rounded-2xl border ${cfg.border} overflow-hidden min-h-96`}
          >
            <div
              className={`${cfg.headerBg} px-4 py-3 flex items-center justify-between`}
            >
              <div className="flex items-center gap-2">
                <span className={cfg.headerText}>{cfg.icon}</span>
                <span className={`font-semibold text-sm ${cfg.headerText}`}>
                  {cfg.label}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-full bg-white/20 ${cfg.headerText}`}
                >
                  {tasks.length}
                </span>
                {colKey === "TODO" && (
                  <Link
                    href="/dashboard/tasks/new"
                    className={`${cfg.headerText} opacity-70 hover:opacity-100`}
                  >
                    <Plus className="w-4 h-4" />
                  </Link>
                )}
              </div>
            </div>

            <div
              className={`flex-1 p-3 space-y-3 overflow-y-auto ${cfg.color}`}
              style={{ maxHeight: "calc(100vh - 260px)" }}
            >
              {tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onStatusChange={handleStatusChange}
                />
              ))}
              {tasks.length === 0 && (
                <div className="flex flex-col items-center justify-center h-32 text-slate-400">
                  <div className="w-10 h-10 rounded-2xl bg-slate-200/60 flex items-center justify-center mb-2">
                    {colKey === "DONE" ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <Plus className="w-5 h-5" />
                    )}
                  </div>
                  <p className="text-xs font-medium">
                    {colKey === "DONE" ? "No completed tasks" : "No tasks here"}
                  </p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
    </div>
  );
}
