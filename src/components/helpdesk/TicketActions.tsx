"use client";

import { useState, useTransition } from "react";
import {
  addTicketCommentAction,
  updateTicketStatusAction,
} from "@/app/actions/tickets";

type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export function TicketActions({ ticket }: { ticket: { id: string; status: string } }) {
  const [pending, startTransition] = useTransition();
  const [comment, setComment] = useState("");
  const [resolution, setResolution] = useState("");
  const [msg, setMsg] = useState("");

  const updateStatus = (status: TicketStatus, res?: string) => {
    setMsg("");
    startTransition(async () => {
      const result = await updateTicketStatusAction(ticket.id, status, res);
      if (!result.ok) {
        setMsg(result.error);
        return;
      }
      setMsg("Updated successfully");
    });
  };

  const addComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    startTransition(async () => {
      const result = await addTicketCommentAction(ticket.id, comment);
      if (!result.ok) {
        setMsg(result.error);
        return;
      }
      setComment("");
      setMsg("Comment posted");
    });
  };

  return (
    <div className="space-y-4">
      {ticket.status !== "CLOSED" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-700 mb-3">Update Status</p>
          {msg && <p className="text-xs text-green-600 mb-2">{msg}</p>}
          <div className="flex flex-wrap gap-2 mb-4">
            {ticket.status === "OPEN" && (
              <button onClick={() => updateStatus("IN_PROGRESS")} disabled={pending}
                className="text-sm bg-yellow-500 text-white rounded-lg px-4 py-2 hover:bg-yellow-600 disabled:opacity-60">
                Mark In Progress
              </button>
            )}
            {(ticket.status === "OPEN" || ticket.status === "IN_PROGRESS") && (
              <>
                <button onClick={() => { if (resolution) updateStatus("RESOLVED", resolution); }} disabled={pending || !resolution}
                  className="text-sm bg-green-600 text-white rounded-lg px-4 py-2 hover:bg-green-700 disabled:opacity-60">
                  Mark Resolved
                </button>
                <button onClick={() => updateStatus("CLOSED")} disabled={pending}
                  className="text-sm bg-slate-500 text-white rounded-lg px-4 py-2 hover:bg-slate-600 disabled:opacity-60">
                  Close Ticket
                </button>
              </>
            )}
          </div>
          {(ticket.status === "OPEN" || ticket.status === "IN_PROGRESS") && (
            <textarea value={resolution} onChange={e => setResolution(e.target.value)} rows={2}
              placeholder="Enter resolution before marking as resolved..."
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          )}
        </div>
      )}

      <form onSubmit={addComment} className="bg-white rounded-2xl border border-slate-200 p-5">
        <p className="text-sm font-semibold text-slate-700 mb-3">Add Comment</p>
        <textarea value={comment} onChange={e => setComment(e.target.value)} rows={3}
          placeholder="Write a comment or update..."
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none mb-3" />
        <button type="submit" disabled={pending || !comment.trim()}
          className="text-sm bg-blue-600 text-white rounded-lg px-4 py-2 hover:bg-blue-700 disabled:opacity-60">
          {pending ? "Posting..." : "Post Comment"}
        </button>
      </form>
    </div>
  );
}
