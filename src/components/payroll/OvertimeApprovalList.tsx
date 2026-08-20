"use client";

import { useEffect, useState } from "react";
import { Check, X, Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

type OtRow = {
  id: string;
  date: string;
  otMinutes: number;
  otRate: number;
  otAmount: number;
  status: string;
  employee: {
    firstName: string;
    lastName: string;
    empCode: string;
    department: { name: string } | null;
  };
};

export function OvertimeApprovalList({ initialStatus = "PENDING" }: { initialStatus?: string }) {
  const [status, setStatus] = useState(initialStatus);
  const [rows, setRows] = useState<OtRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async (s: string) => {
    setLoading(true);
    const res = await fetch(`/api/overtime?status=${s}`);
    const d = await res.json();
    setRows(d.records ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load(status);
  }, [status]);

  const act = async (id: string, action: "APPROVED" | "REJECTED") => {
    setBusy(id);
    await fetch(`/api/overtime/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: action }),
    });
    setBusy(null);
    void load(status);
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {["PENDING", "APPROVED", "REJECTED"].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-lg border ${
              status === s
                ? "bg-[var(--brand-primary)] text-white border-transparent"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-32 animate-pulse bg-slate-100 rounded-xl" />
      ) : rows.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-8">No records</p>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div
              key={r.id}
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {r.employee.firstName} {r.employee.lastName}{" "}
                  <span className="text-xs font-mono text-slate-400">
                    {r.employee.empCode}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  {new Date(r.date).toLocaleDateString("en-PK")} ·{" "}
                  {Math.floor(r.otMinutes / 60)}h {r.otMinutes % 60}m OT ·{" "}
                  {formatCurrency(r.otAmount)} @ Rs {r.otRate}/hr
                </p>
              </div>
              {r.status === "PENDING" && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy === r.id}
                    onClick={() => void act(r.id, "APPROVED")}
                    className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-600 text-white"
                  >
                    {busy === r.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busy === r.id}
                    onClick={() => void act(r.id, "REJECTED")}
                    className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-200 text-red-700"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              )}
              {r.status !== "PENDING" && (
                <span className="text-xs font-semibold text-slate-500">
                  {r.status}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
