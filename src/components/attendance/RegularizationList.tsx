"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { getStatusColor } from "@/lib/utils";
import { parseAttachments } from "@/lib/attendance-regularization";

export type RegRow = {
  id: string;
  date: string;
  reasonType: string;
  reasonText: string;
  requestedCheckIn: string | null;
  requestedCheckOut: string | null;
  creditHours: number | null;
  applyTo: string;
  attachmentUrls: string;
  status: string;
  reviewNote: string | null;
  createdAt: string;
  employeeId?: string;
  employee?: {
    id?: string;
    firstName: string;
    lastName: string;
    empCode: string;
    department?: { name: string } | null;
  };
};

export function RegularizationList({
  rows,
  canReview,
  myEmployeeId = null,
}: {
  rows: RegRow[];
  canReview: boolean;
  myEmployeeId?: string | null;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function act(id: string, status: "APPROVED" | "REJECTED" | "CANCELLED") {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/attendance/regularization/${id}`, {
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
        <p className="text-sm text-slate-500">No regularization requests yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {rows.map((r) => {
        const files = parseAttachments(r.attachmentUrls);
        return (
          <article
            key={r.id}
            className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-1.5">
                {r.employee && (
                  <p className="text-sm font-semibold text-slate-800">
                    {r.employee.firstName} {r.employee.lastName}{" "}
                    <span className="font-mono text-xs font-medium text-slate-400">
                      {r.employee.empCode}
                    </span>
                  </p>
                )}
                <p className="text-xs text-slate-500">
                  {new Date(r.date).toLocaleDateString("en-PK", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}{" "}
                  · {r.reasonType.replace(/_/g, " ")} · apply {r.applyTo}
                </p>
                <p className="text-sm leading-relaxed text-slate-700">
                  {r.reasonText}
                </p>
                <p className="text-xs text-slate-500">
                  Requested: {r.requestedCheckIn || "—"} →{" "}
                  {r.requestedCheckOut || "—"}
                  {r.creditHours != null ? ` · +${r.creditHours}h credit` : ""}
                </p>
                {files.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {files.map((url, i) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-slate-50"
                      >
                        Evidence {i + 1}
                      </a>
                    ))}
                  </div>
                )}
                {r.reviewNote && (
                  <p className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                    HR note: {r.reviewNote}
                  </p>
                )}
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusColor(r.status)}`}
              >
                {r.status}
              </span>
            </div>

            {r.status === "PENDING" && canReview && (
              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                <input
                  className="form-input text-xs"
                  placeholder="Review note (optional)"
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
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {busyId === r.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    Approve & fix attendance
                  </button>
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => void act(r.id, "REJECTED")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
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
                  className="mt-3 text-xs font-semibold text-slate-500 hover:text-red-600"
                >
                  Cancel request
                </button>
              )}
          </article>
        );
      })}
    </div>
  );
}
