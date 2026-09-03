"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addTaskCommentAction,
  updateTaskStatusAction,
} from "@/app/actions/tasks";
import { CheckCircle2, ExternalLink, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { ModalShell } from "@/components/shared/ModalShell";

type Submission = {
  id: string;
  notes: string;
  linkUrl: string | null;
  status: string;
  reviewNote: string | null;
  createdAt: string | Date;
};

export function TaskStatusActions({
  task,
  isAssignee,
  isManager,
  canSubmitForAssignee = false,
  latestSubmission,
}: {
  task: { id: string; status: string };
  isAssignee: boolean;
  isManager: boolean;
  canSubmitForAssignee?: boolean;
  latestSubmission?: Submission | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [showSubmit, setShowSubmit] = useState(false);
  const [notes, setNotes] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateStatus = (status: string) => {
    setError("");
    startTransition(async () => {
      const res = await updateTaskStatusAction(task.id, status);
      if (!res.ok) setError(res.error);
      else router.refresh();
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
      router.refresh();
    });
  };

  async function submitWork() {
    if (notes.trim().length < 10) {
      setError("Please describe your work (at least 10 characters)");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/tasks/${task.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: notes.trim(),
          linkUrl: linkUrl.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submit failed");
      setShowSubmit(false);
      setNotes("");
      setLinkUrl("");
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  const showSubmitCta =
    (isAssignee || canSubmitForAssignee) &&
    task.status !== "DONE" &&
    task.status !== "CANCELLED" &&
    task.status !== "REVIEW";

  const managerReviewActions =
    isManager && task.status === "REVIEW" && latestSubmission?.status === "PENDING";

  return (
    <div className="space-y-4">
      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      {/* Submission status card */}
      {latestSubmission && (
        <div
          className={cn(
            "rounded-2xl border p-5 relative overflow-hidden",
            latestSubmission.status === "ACCEPTED"
              ? "border-sky-200 bg-sky-50/60"
              : latestSubmission.status === "PENDING"
                ? "border-amber-200 bg-amber-50/50"
                : "border-orange-200 bg-orange-50/50"
          )}
        >
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "h-12 w-12 rounded-full flex items-center justify-center shrink-0 border-2",
                latestSubmission.status === "ACCEPTED"
                  ? "bg-sky-500 border-sky-400 text-white"
                  : latestSubmission.status === "PENDING"
                    ? "bg-white border-amber-300 text-amber-500"
                    : "bg-white border-orange-300 text-orange-500"
              )}
            >
              <CheckCircle2 className="h-7 w-7" strokeWidth={2.25} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800">
                {latestSubmission.status === "ACCEPTED"
                  ? "Work accepted"
                  : latestSubmission.status === "PENDING"
                    ? "Submitted — waiting for review"
                    : "Changes requested — please resubmit"}
              </p>
              <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap">
                {latestSubmission.notes}
              </p>
              {latestSubmission.linkUrl && (
                <a
                  href={latestSubmission.linkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-sky-700 font-medium mt-2 hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  Open delivery link
                </a>
              )}
              {latestSubmission.reviewNote && (
                <p className="text-xs text-slate-500 mt-2">
                  Reviewer note: {latestSubmission.reviewNote}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Progress actions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <p className="text-sm font-semibold text-slate-700 mb-3">Update Progress</p>
        <div className="flex flex-wrap gap-2">
          {isAssignee && task.status === "TODO" && (
            <button
              type="button"
              onClick={() => updateStatus("IN_PROGRESS")}
              disabled={pending}
              className="text-sm rounded-xl px-5 py-2.5 font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
            >
              Start Task
            </button>
          )}

          {showSubmitCta && (
            <button
              type="button"
              onClick={() => setShowSubmit(true)}
              disabled={pending}
              className="text-sm rounded-xl px-5 py-2.5 font-semibold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              <Send className="h-4 w-4" />
              Submit Work
            </button>
          )}

          {isAssignee &&
            task.status === "IN_PROGRESS" &&
            latestSubmission?.status === "CHANGES_REQUESTED" && (
              <button
                type="button"
                onClick={() => setShowSubmit(true)}
                className="text-sm rounded-xl px-5 py-2.5 font-semibold bg-sky-600 hover:bg-sky-700 text-white inline-flex items-center gap-1.5"
              >
                <Send className="h-4 w-4" />
                Resubmit Work
              </button>
            )}

          {isManager && task.status === "TODO" && (
            <button
              type="button"
              onClick={() => updateStatus("IN_PROGRESS")}
              disabled={pending}
              className="text-sm rounded-xl px-5 py-2.5 font-semibold bg-blue-600 text-white disabled:opacity-60"
            >
              Start Task
            </button>
          )}

          {isManager && task.status !== "DONE" && task.status !== "CANCELLED" && (
            <button
              type="button"
              onClick={() => updateStatus("CANCELLED")}
              disabled={pending}
              className="text-sm bg-slate-100 text-slate-600 rounded-xl px-4 py-2.5 hover:bg-slate-200 disabled:opacity-60"
            >
              Cancel Task
            </button>
          )}

          {managerReviewActions && latestSubmission && (
            <>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    const res = await fetch(
                      `/api/tasks/submissions/${latestSubmission.id}/review`,
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "ACCEPT" }),
                      }
                    );
                    const data = await res.json();
                    if (!res.ok) setError(data.error || "Failed");
                    else router.refresh();
                  });
                }}
                className="text-sm rounded-xl px-5 py-2.5 font-semibold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-60"
              >
                Accept & Complete
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  const note = window.prompt("What should they change?");
                  if (note === null) return;
                  startTransition(async () => {
                    const res = await fetch(
                      `/api/tasks/submissions/${latestSubmission.id}/review`,
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "CHANGES",
                          reviewNote: note || "Please revise and resubmit",
                        }),
                      }
                    );
                    const data = await res.json();
                    if (!res.ok) setError(data.error || "Failed");
                    else router.refresh();
                  });
                }}
                className="text-sm rounded-xl px-5 py-2.5 font-semibold bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-60"
              >
                Request Changes
              </button>
            </>
          )}
        </div>
        {isAssignee && !isManager && (
          <p className="text-xs text-slate-500 mt-3">
            When your work is ready, use <strong>Submit Work</strong> with notes
            and an optional Drive/link. Your assigner will review it.
          </p>
        )}
      </div>

      <form
        onSubmit={addComment}
        className="bg-white rounded-2xl border border-slate-200 p-5"
      >
        <p className="text-sm font-semibold text-slate-700 mb-3">
          Add Comment / Update
        </p>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          placeholder="Share progress, ask questions, or add notes..."
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none mb-3"
        />
        <button
          type="submit"
          disabled={pending || !comment.trim()}
          className="text-sm bg-slate-800 text-white rounded-xl px-5 py-2.5 hover:bg-slate-700 disabled:opacity-60 font-medium"
        >
          {pending ? "Posting..." : "Post Comment"}
        </button>
      </form>

      {/* Submit modal */}
      {showSubmit && (
        <ModalShell
          labelledBy="task-submit-title"
          onBackdropClick={() => setShowSubmit(false)}
          className="max-w-md p-5"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="h-11 w-11 rounded-full bg-sky-100 border-2 border-sky-400 flex items-center justify-center text-sky-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3
                id="task-submit-title"
                className="text-base font-semibold text-slate-900"
              >
                Submit your work
              </h3>
              <p className="text-xs text-slate-500">
                Your assigner will see this on Daily Team Cards
              </p>
            </div>
          </div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            What did you complete? *
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            maxLength={2000}
            placeholder="Describe the work you finished today…"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 mb-3"
          />
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Drive / project link (optional)
          </label>
          <input
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://drive.google.com/…"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40 mb-4"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSubmit(false)}
              className="text-sm px-3 py-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting || notes.trim().length < 10}
              onClick={() => void submitWork()}
              className="text-sm font-semibold px-4 py-2 rounded-xl bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Send className="h-4 w-4" />
              {submitting ? "Submitting…" : "Submit"}
            </button>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
