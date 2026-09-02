"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

export function BulkMarkPaidButton({
  month,
  year,
  employeeId,
  label,
}: {
  month: number;
  year: number;
  employeeId?: string | null;
  label?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const run = async () => {
    const target = employeeId ? "selected employee" : "all visible employees";
    if (!confirm(`Mark ${target} as paid for ${month}/${year}?`)) return;

    setLoading(true);
    setMessage("");
    try {
      const res = await apiFetch<{ updated?: number }>("/api/payroll/bulk", {
        method: "POST",
        body: JSON.stringify({ month, year, employeeId: employeeId || undefined }),
      });
      if (!res.ok) throw new Error(res.error ?? "Failed");
      setMessage(`${res.data?.updated ?? 0} payroll records marked paid.`);
      router.refresh();
    } catch (e: unknown) {
      setMessage(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-3 flex-wrap">
      {message && (
        <span className="inline-flex items-center gap-1 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-2.5 py-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {message}
        </span>
      )}
      <button
        type="button"
        onClick={run}
        disabled={loading}
        className="text-sm bg-green-600 text-white rounded-xl px-4 py-2 hover:bg-green-700 disabled:opacity-60"
      >
        {loading ? "Updating..." : label ?? (employeeId ? "Mark Selected as Paid" : "Mark All as Paid")}
      </button>
    </div>
  );
}
