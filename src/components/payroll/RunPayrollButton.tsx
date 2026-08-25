"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";

export function RunPayrollButton({ month, year }: { month: number; year: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [allowances, setAllowances] = useState("0");

  const run = async () => {
    if (!confirm(`Run payroll for ${month}/${year}? This will create payroll records for all active employees.`)) return;
    setLoading(true); setMsg("");
    try {
      const { apiFetch } = await import("@/lib/api-client");
      const res = await apiFetch<{ processed?: number; skipped?: number }>("/api/payroll/run", {
        method: "POST",
        body: JSON.stringify({ month, year, allowances: Number(allowances) || 0 }),
      });
      if (!res.ok) throw new Error(res.error ?? "Failed");
      setMsg(`Processed ${res.data?.processed ?? 0} (skipped ${res.data?.skipped ?? 0})`);
      router.refresh();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <label className="text-xs text-slate-600 flex items-center gap-1.5">
        Allowances
        <input
          type="number"
          min={0}
          value={allowances}
          onChange={(e) => setAllowances(e.target.value)}
          className="w-24 border border-slate-200 rounded-lg px-2 py-1.5 text-sm"
        />
      </label>
      {msg && <span className="text-xs text-green-600 font-medium">{msg}</span>}
      <button onClick={run} disabled={loading}
        className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700 disabled:opacity-60">
        <Play className="w-4 h-4" />{loading ? "Running..." : "Run Payroll"}
      </button>
    </div>
  );
}
