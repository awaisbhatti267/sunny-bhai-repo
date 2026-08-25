"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

export function MarkPaidButton({
  recordId,
  status,
  canMarkPaid = true,
}: {
  recordId: string;
  status: string;
  canMarkPaid?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (status !== "PROCESSED" || !canMarkPaid) return null;

  const markPaid = async () => {
    setLoading(true);
    setError("");
    const res = await apiFetch(`/api/payroll/${recordId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "PAID" }),
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed");
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex flex-col items-end gap-1 print:hidden">
      <button
        onClick={markPaid}
        disabled={loading}
        className="text-sm bg-green-600 text-white rounded-xl px-4 py-2 hover:bg-green-700 font-medium disabled:opacity-50"
      >
        {loading ? "Updating..." : "Mark as Paid"}
      </button>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
