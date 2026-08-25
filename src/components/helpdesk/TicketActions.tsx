"use client";

import { useState, useTransition } from "react";
import {
  addTicketCommentAction,
  updateTicketStatusAction,
} from "@/app/actions/tickets";

type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export function TicketActions({
  ticket,
  isOwner = false,
  canManage = false,
}: {
  ticket: { id: string; status: string };
  /** Logged-in user owns this ticket */
  isOwner?: boolean;
  /** HR / admin — full status workflow */
  canManage?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [comment, setComment] = useState("");
  const [resolution, setResolution] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const updateStatus = (status: TicketStatus, res?: string) => {
    setMsg("");
    setErr("");
    startTransition(async () => {
      const result = await updateTicketStatusAction(ticket.id, status, res);
      if (!result.ok) {
        setErr(result.error);
        return;
      }
      setMsg(
        status === "CLOSED" ? "Ticket closed" : "Updated successfully"
      );
    });
  };

  const addComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setMsg("");
    setErr("");
    startTransition(async () => {
      const result = await addTicketCommentAction(ticket.id, comment);
      if (!result.ok) {
        setErr(result.error);
        return;
      }
      setComment("");
      setMsg("Comment posted");
    });
  };

  const canCloseOwn =
    isOwner &&
    !canManage &&
    ticket.status !== "CLOSED" &&
    ["OPEN", "IN_PROGRESS", "RESOLVED"].includes(ticket.status);

  const showHrActions = canManage && ticket.status !== "CLOSED";

  return (
    <div className="space-y-4">
      {(err || msg) && (
        <p
          className={`text-xs px-1 ${err ? "text-red-600" : "text-green-600"}`}
        >
          {err || msg}
        </p>
      )}

      {showHrActions && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-700 mb-3">
            Update Status
          </p>
          <div className="flex flex-wrap gap-2 mb-4">
            {ticket.status === "OPEN" && (
              <button
                type="button"
                onClick={() => updateStatus("IN_PROGRESS")}
                disabled={pending}
                className="text-sm bg-amber-500 text-white rounded-lg px-4 py-2 hover:bg-amber-600 disabled:opacity-60"
              >
                Mark In Progress
              </button>
            )}
            {(ticket.status === "OPEN" || ticket.status === "IN_PROGRESS") && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (resolution) updateStatus("RESOLVED", resolution);
                  }}
                  disabled={pending || !resolution}
                  className="text-sm bg-green-600 text-white rounded-lg px-4 py-2 hover:bg-green-700 disabled:opacity-60"
                >
                  Mark Resolved
                </button>
                <button
                  type="button"
                  onClick={() => updateStatus("CLOSED")}
                  disabled={pending}
                  className="text-sm bg-slate-500 text-white rounded-lg px-4 py-2 hover:bg-slate-600 disabled:opacity-60"
                >
                  Close Ticket
                </button>
              </>
            )}
            {ticket.status === "RESOLVED" && (
              <button
                type="button"
                onClick={() => updateStatus("CLOSED")}
                disabled={pending}
                className="text-sm bg-slate-500 text-white rounded-lg px-4 py-2 hover:bg-slate-600 disabled:opacity-60"
              >
                Close Ticket
              </button>
            )}
          </div>
          {(ticket.status === "OPEN" || ticket.status === "IN_PROGRESS") && (
            <textarea
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
              rows={2}
              placeholder="Enter resolution before marking as resolved..."
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          )}
        </div>
      )}

      {canCloseOwn && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-700 mb-1">
            Close your ticket
          </p>
          <p className="text-xs text-slate-500 mb-3">
            Closing cancels this request. You can still comment until then.
          </p>
          <button
            type="button"
            onClick={() => {
              if (
                confirm(
                  "Close this ticket? It will be marked closed/cancelled."
                )
              ) {
                updateStatus("CLOSED");
              }
            }}
            disabled={pending}
            className="text-sm bg-slate-700 text-white rounded-lg px-4 py-2 hover:bg-slate-800 disabled:opacity-60"
          >
            {pending ? "Closing…" : "Close Ticket"}
          </button>
        </div>
      )}

      {ticket.status !== "CLOSED" && (
        <form
          onSubmit={addComment}
          className="bg-white rounded-2xl border border-slate-200 p-5"
        >
          <p className="text-sm font-semibold text-slate-700 mb-3">
            Add Comment
          </p>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="Write a comment or update..."
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none mb-3"
          />
          <button
            type="submit"
            disabled={pending || !comment.trim()}
            className="text-sm bg-blue-600 text-white rounded-lg px-4 py-2 hover:bg-blue-700 disabled:opacity-60"
          >
            {pending ? "Posting..." : "Post Comment"}
          </button>
        </form>
      )}
    </div>
  );
}
