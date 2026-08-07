"use client";

import { useState, useTransition } from "react";
import { updateExpenseStatusAction } from "@/app/actions/expense";

export function ExpenseApproveButton({
  claimId,
  status,
  canApprove = true,
  canMarkPaid = true,
}: {
  claimId: string;
  status: string;
  canApprove?: boolean;
  canMarkPaid?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  if (status !== "PENDING" && status !== "APPROVED") return null;
  if (status === "PENDING" && !canApprove) return null;
  if (status === "APPROVED" && !canMarkPaid) return null;

  const update = (newStatus: "APPROVED" | "REJECTED" | "PAID") => {
    setError("");
    startTransition(async () => {
      const res = await updateExpenseStatusAction(claimId, newStatus);
      if (!res.ok) setError(res.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-1">
        {status === "PENDING" && canApprove && (
          <>
            <button
              onClick={() => update("APPROVED")}
              disabled={pending}
              className="text-xs bg-green-100 text-green-700 px-2.5 py-1 rounded-lg hover:bg-green-200 font-medium disabled:opacity-50"
            >
              Approve
            </button>
            <button
              onClick={() => update("REJECTED")}
              disabled={pending}
              className="text-xs bg-red-100 text-red-700 px-2.5 py-1 rounded-lg hover:bg-red-200 font-medium disabled:opacity-50"
            >
              Reject
            </button>
          </>
        )}
        {status === "APPROVED" && canMarkPaid && (
          <button
            onClick={() => update("PAID")}
            disabled={pending}
            className="text-xs bg-blue-100 text-blue-700 px-2.5 py-1 rounded-lg hover:bg-blue-200 font-medium disabled:opacity-50"
          >
            Mark Paid
          </button>
        )}
      </div>
      {error && <p className="text-[11px] text-red-600 max-w-[180px] text-right">{error}</p>}
    </div>
  );
}
