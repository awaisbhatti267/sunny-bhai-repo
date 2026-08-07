"use client";

import { useState, useTransition } from "react";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { updateTravelStatusAction } from "@/app/actions/travel";

export function TravelApproveButton({
  requestId,
  status,
  canApprove = true,
}: {
  requestId: string;
  status: string;
  canApprove?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  if (status !== "PENDING") {
    return (
      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
        status === "APPROVED" ? "bg-green-100 text-green-700" :
        status === "REJECTED" ? "bg-red-100 text-red-700" :
        "bg-slate-100 text-slate-600"
      }`}>{status}</span>
    );
  }

  if (!canApprove) {
    return (
      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-yellow-100 text-yellow-700">
        PENDING
      </span>
    );
  }

  const act = (newStatus: "APPROVED" | "REJECTED") => {
    setLoading(newStatus);
    setError("");
    startTransition(async () => {
      const res = await updateTravelStatusAction(requestId, newStatus);
      setLoading(null);
      if (!res.ok) setError(res.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        <button onClick={() => act("APPROVED")} disabled={pending || !!loading}
          className="flex items-center gap-1 text-xs bg-green-50 border border-green-200 text-green-700 px-2.5 py-1.5 rounded-lg hover:bg-green-600 hover:text-white hover:border-green-600 transition-all disabled:opacity-50">
          {loading === "APPROVED" ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3" />} Approve
        </button>
        <button onClick={() => act("REJECTED")} disabled={pending || !!loading}
          className="flex items-center gap-1 text-xs bg-red-50 border border-red-200 text-red-700 px-2.5 py-1.5 rounded-lg hover:bg-red-600 hover:text-white hover:border-red-600 transition-all disabled:opacity-50">
          {loading === "REJECTED" ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3 h-3" />} Reject
        </button>
      </div>
      {error && <p className="text-[11px] text-red-600">{error}</p>}
    </div>
  );
}
