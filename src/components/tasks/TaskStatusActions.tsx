"use client";

import { useState, useTransition } from "react";
import { addTaskCommentAction, updateTaskStatusAction } from "@/app/actions/tasks";

const TRANSITIONS: Record<string, { label: string; next: string; cls: string }[]> = {
  TODO: [{ label: "Start Task", next: "IN_PROGRESS", cls: "bg-blue-600 hover:bg-blue-700 text-white" }],
  IN_PROGRESS: [
    { label: "Submit for Review", next: "REVIEW", cls: "bg-purple-600 hover:bg-purple-700 text-white" },
    { label: "Mark Complete", next: "DONE", cls: "bg-green-600 hover:bg-green-700 text-white" },
  ],
  REVIEW: [
    { label: "Approve & Complete", next: "DONE", cls: "bg-green-600 hover:bg-green-700 text-white" },
    { label: "Send Back", next: "IN_PROGRESS", cls: "bg-orange-500 hover:bg-orange-600 text-white" },
  ],
  DONE: [],
  CANCELLED: [],
};

export function TaskStatusActions({ task }: { task: { id: string; status: string } }) {
  const [pending, startTransition] = useTransition();
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const transitions = TRANSITIONS[task.status] ?? [];

  const updateStatus = (status: string) => {
    setError("");
    startTransition(async () => {
      const res = await updateTaskStatusAction(task.id, status);
      if (!res.ok) setError(res.error);
    });
  };

  const addComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setError("");
    startTransition(async () => {
      const res = await addTaskCommentAction(task.id, comment);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setComment("");
    });
  };

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {transitions.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-700 mb-3">Update Progress</p>
          <div className="flex flex-wrap gap-2">
            {transitions.map(t => (
              <button key={t.next} onClick={() => updateStatus(t.next)} disabled={pending}
                className={`text-sm rounded-xl px-5 py-2.5 font-semibold transition-colors disabled:opacity-60 ${t.cls}`}>
                {pending ? "Updating..." : t.label}
              </button>
            ))}
            {task.status !== "DONE" && task.status !== "CANCELLED" && (
              <button onClick={() => updateStatus("CANCELLED")} disabled={pending}
                className="text-sm bg-slate-100 text-slate-600 rounded-xl px-4 py-2.5 hover:bg-slate-200 disabled:opacity-60">
                Cancel Task
              </button>
            )}
          </div>
        </div>
      )}

      <form onSubmit={addComment} className="bg-white rounded-2xl border border-slate-200 p-5">
        <p className="text-sm font-semibold text-slate-700 mb-3">Add Comment / Update</p>
        <textarea value={comment} onChange={e => setComment(e.target.value)} rows={3}
          placeholder="Share progress, ask questions, or add notes..."
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none mb-3" />
        <button type="submit" disabled={pending || !comment.trim()}
          className="text-sm bg-slate-800 text-white rounded-xl px-5 py-2.5 hover:bg-slate-700 disabled:opacity-60 font-medium">
          {pending ? "Posting..." : "Post Comment"}
        </button>
      </form>
    </div>
  );
}
