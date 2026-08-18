"use client";

import { useState, useTransition } from "react";
import {
  deleteLeaveAction,
  updateLeaveStatusAction,
} from "@/app/actions/leave";

export function LeaveApprovalButton({
  leaveId,
  status,
  canCancel = false,
  canApprove = true,
  canDelete = false,
}: {
  leaveId: string;
  status: string;
  canCancel?: boolean;
  canApprove?: boolean;
  canDelete?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const showStatusActions = status === "PENDING" && (canApprove || canCancel);
  if (!showStatusActions && !canDelete) return null;

  const update = (newStatus: "APPROVED" | "REJECTED" | "CANCELLED") => {
    setError("");
    startTransition(async () => {
      const res = await updateLeaveStatusAction(leaveId, newStatus);
      if (!res.ok) setError(res.error);
    });
  };

  const remove = () => {
    if (!confirm("Delete this leave request permanently?")) return;
    setError("");
    startTransition(async () => {
      const res = await deleteLeaveAction(leaveId);
      if (!res.ok) setError(res.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap gap-1 justify-end">
        {showStatusActions && canApprove && (
          <>
            <button
              onClick={() => update("APPROVED")}
              disabled={pending}
              className="text-xs bg-green-100 text-green-700 px-2.5 py-1 rounded-lg hover:bg-green-200 font-medium disabled:opacity-50 transition-colors"
            >
              Approve
            </button>
            <button
              onClick={() => update("REJECTED")}
              disabled={pending}
              className="text-xs bg-red-100 text-red-700 px-2.5 py-1 rounded-lg hover:bg-red-200 font-medium disabled:opacity-50 transition-colors"
            >
              Reject
            </button>
          </>
        )}
        {showStatusActions && canCancel && (
          <button
            onClick={() => update("CANCELLED")}
            disabled={pending}
            className="text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg hover:bg-slate-200 font-medium disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
        )}
        {canDelete && (
          <button
            onClick={remove}
            disabled={pending}
            className="text-xs bg-rose-50 text-rose-700 px-2.5 py-1 rounded-lg hover:bg-rose-100 font-medium disabled:opacity-50 transition-colors"
          >
            Delete
          </button>
        )}
      </div>
      {error && (
        <p className="text-[11px] text-red-600 max-w-[180px] text-right">
          {error}
        </p>
      )}
    </div>
  );
}
