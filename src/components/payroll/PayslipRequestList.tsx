"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Download, Eye, Loader2, X } from "lucide-react";
import { getStatusColor } from "@/lib/utils";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export type ApprovedSlipLink = {
  id: string;
  month: number;
  year: number;
};

export type PayslipReqRow = {
  id: string;
  monthCount: number;
  reasonType: string;
  reasonText: string;
  status: string;
  reviewNote: string | null;
  createdAt: string;
  employeeId?: string;
  /** Filled after HR approve — employee can View / Download these */
  approvedSlips?: ApprovedSlipLink[];
  employee?: {
    id?: string;
    firstName: string;
    lastName: string;
    empCode: string;
    email?: string;
    department?: { name: string } | null;
  };
};

export function PayslipRequestList({
  rows,
  canReview,
  myEmployeeId = null,
}: {
  rows: PayslipReqRow[];
  canReview: boolean;
  myEmployeeId?: string | null;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function act(
    id: string,
    status: "APPROVED" | "REJECTED" | "CANCELLED"
  ) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/payslip-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          reviewNote: note[id] || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-12 text-center">
        <p className="text-sm text-slate-500">No payslip requests yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}
      {rows.map((r) => (
        <div
          key={r.id}
          className="min-h-[108px] space-y-2 rounded-2xl border border-sky-100/70 bg-gradient-to-b from-white to-sky-50/20 p-5 shadow-[0_3px_12px_-8px_rgba(14,165,233,0.2),inset_0_1px_0_rgba(255,255,255,0.95)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              {r.employee && (
                <p className="text-sm font-semibold text-slate-800">
                  {r.employee.firstName} {r.employee.lastName}{" "}
                  <span className="font-mono text-xs text-slate-400">
                    {r.employee.empCode}
                  </span>
                </p>
              )}
              <p className="text-xs text-slate-500">
                Last <strong>{r.monthCount}</strong> month
                {r.monthCount > 1 ? "s" : ""} ·{" "}
                {r.reasonType.replace(/_/g, " ")} ·{" "}
                {new Date(r.createdAt).toLocaleDateString("en-PK")}
              </p>
              <p className="text-sm text-slate-700 mt-1">{r.reasonText}</p>
              {r.reviewNote && (
                <p className="text-xs text-slate-500 mt-1">
                  HR note: {r.reviewNote}
                </p>
              )}
            </div>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${getStatusColor(r.status)}`}
            >
              {r.status}
            </span>
          </div>

          {r.status === "PENDING" && canReview && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <input
                className="form-input text-xs"
                placeholder="Review note (required if rejecting)"
                value={note[r.id] || ""}
                onChange={(e) =>
                  setNote((n) => ({ ...n, [r.id]: e.target.value }))
                }
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => void act(r.id, "APPROVED")}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busyId === r.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  Approve (reason valid)
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => void act(r.id, "REJECTED")}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                  Reject
                </button>
              </div>
            </div>
          )}

          {r.status === "PENDING" &&
            !canReview &&
            myEmployeeId &&
            (r.employeeId === myEmployeeId ||
              r.employee?.id === myEmployeeId) && (
              <button
                type="button"
                disabled={busyId === r.id}
                onClick={() => void act(r.id, "CANCELLED")}
                className="text-xs font-semibold text-slate-500 hover:text-red-600"
              >
                Cancel request
              </button>
            )}

          {r.status === "APPROVED" &&
            !canReview &&
            (r.approvedSlips?.length ?? 0) > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <p className="text-[11px] font-semibold text-emerald-800">
                  Approved — View / Download your slips below
                </p>
                <div className="space-y-1.5">
                  {r.approvedSlips!.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50/80 border border-emerald-100 px-3 py-2"
                    >
                      <span className="text-xs font-medium text-slate-800">
                        {MONTHS[s.month - 1]} {s.year}
                      </span>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/my-payslips/${s.id}?requestId=${r.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </Link>
                        <Link
                          href={`/dashboard/my-payslips/${s.id}?requestId=${r.id}&download=1`}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-[var(--brand-primary)] text-[var(--brand-on-primary)]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {r.status === "APPROVED" &&
            !canReview &&
            !(r.approvedSlips?.length ?? 0) && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                Approved, but no processed payslips found yet for the last{" "}
                {r.monthCount} month(s). Contact HR.
              </p>
            )}
        </div>
      ))}
    </div>
  );
}
