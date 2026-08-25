"use client";

import { useState, useTransition } from "react";
import {
  deleteLeaveAction,
  updateLeaveStatusAction,
} from "@/app/actions/leave";

export function LeaveApprovalButton({
  leaveId,
  status,
  leaveTypeIsPaid = true,
  canCancel = false,
  canApprove = true,
  canDelete = false,
}: {
  leaveId: string;
  status: string;
  leaveTypeIsPaid?: boolean;
  canCancel?: boolean;
  canApprove?: boolean;
  canDelete?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const showStatusActions = status === "PENDING" && (canApprove || canCancel);
  if (!showStatusActions && !canDelete) return null;

  const approve = (impact: "PAID" | "UNPAID") => {
    setError("");
    startTransition(async () => {
      const res = await updateLeaveStatusAction(leaveId, "APPROVED", {
        approvedPayImpact: impact,
      });
      if (!res.ok) setError(res.error);
    });
  };

  const reject = () => {
    setError("");
    startTransition(async () => {
      const res = await updateLeaveStatusAction(leaveId, "REJECTED");
      if (!res.ok) setError(res.error);
    });
  };

  const cancel = () => {
    setError("");
    startTransition(async () => {
      const res = await updateLeaveStatusAction(leaveId, "CANCELLED");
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
              onClick={() => approve("PAID")}
              disabled={pending}
              title="No salary deduction"
              className="text-xs bg-green-100 text-green-800 px-2.5 py-1 rounded-lg hover:bg-green-200 font-medium disabled:opacity-50 transition-colors"
            >
              Approve (Paid)
            </button>
            <button
              onClick={() => approve("UNPAID")}
              disabled={pending}
              title="Salary will be deducted (LOP)"
              className="text-xs bg-amber-100 text-amber-800 px-2.5 py-1 rounded-lg hover:bg-amber-200 font-medium disabled:opacity-50 transition-colors"
            >
              Approve (Unpaid)
            </button>
            <button
              onClick={reject}
              disabled={pending}
              className="text-xs bg-red-100 text-red-700 px-2.5 py-1 rounded-lg hover:bg-red-200 font-medium disabled:opacity-50 transition-colors"
            >
              Reject
            </button>
          </>
        )}
        {showStatusActions && canCancel && (
          <button
            onClick={cancel}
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
      {showStatusActions && canApprove && !leaveTypeIsPaid && (
        <p className="text-[10px] text-slate-400 max-w-[200px] text-right">
          Leave type is unpaid — use Paid only for special HR approval
        </p>
      )}
      {error && (
        <p className="text-[11px] text-red-600 max-w-[200px] text-right">
          {error}
        </p>
      )}
    </div>
  );
}
