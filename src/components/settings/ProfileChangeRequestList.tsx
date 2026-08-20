"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { getStatusColor } from "@/lib/utils";
import {
  parseProposedJson,
  PROFILE_FIELD_LABELS,
  canReviewProfileRequest,
  type ProfileChangeFields,
} from "@/lib/profile-change-request";

export type ProfileChangeReqRow = {
  id: string;
  status: string;
  note: string | null;
  reviewNote: string | null;
  proposedJson: string;
  currentJson: string;
  createdAt: string;
  employeeId?: string;
  requesterRole?: string;
  employee?: {
    id?: string;
    firstName: string;
    lastName: string;
    empCode: string;
    email?: string;
    department?: { name: string } | null;
  };
};

function fieldPairs(proposed: ProfileChangeFields, current: ProfileChangeFields) {
  const rows: { key: string; label: string; from: string; to: string }[] = [];
  const flat = (
    obj: ProfileChangeFields,
    prefix = ""
  ): Record<string, string | null | undefined> => {
    const out: Record<string, string | null | undefined> = {
      [`${prefix}phone`]: obj.phone,
      [`${prefix}address`]: obj.address,
      [`${prefix}city`]: obj.city,
      [`${prefix}country`]: obj.country,
      [`${prefix}gender`]: obj.gender,
      [`${prefix}dateOfBirth`]: obj.dateOfBirth,
    };
    if (obj.emergency) {
      out[`${prefix}emergency.name`] = obj.emergency.name;
      out[`${prefix}emergency.relation`] = obj.emergency.relation;
      out[`${prefix}emergency.phone`] = obj.emergency.phone;
      out[`${prefix}emergency.email`] = obj.emergency.email;
    }
    return out;
  };
  const p = flat(proposed);
  const c = flat(current);
  const keys = new Set([...Object.keys(p), ...Object.keys(c)]);
  for (const key of keys) {
    const to = p[key] ?? null;
    const from = c[key] ?? null;
    if ((to ?? "") === (from ?? "")) continue;
    rows.push({
      key,
      label: PROFILE_FIELD_LABELS[key] || key,
      from: from || "—",
      to: to || "—",
    });
  }
  return rows;
}

export function ProfileChangeRequestList({
  rows,
  canReview,
  myEmployeeId = null,
  viewerRole,
}: {
  rows: ProfileChangeReqRow[];
  canReview: boolean;
  myEmployeeId?: string | null;
  viewerRole?: string;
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
      const res = await fetch(`/api/profile-change-requests/${id}`, {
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
      <p className="text-sm text-slate-500 text-center py-6">
        No profile change requests yet
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {error}
        </div>
      )}
      {rows.map((r) => {
        const proposed = parseProposedJson(r.proposedJson);
        const current = parseProposedJson(r.currentJson);
        const diffs = fieldPairs(proposed, current);
        const showReview =
          r.status === "PENDING" &&
          canReview &&
          (!viewerRole ||
            canReviewProfileRequest(
              viewerRole,
              r.requesterRole ?? "EMPLOYEE"
            ));
        return (
          <div
            key={r.id}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-2"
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
                  {new Date(r.createdAt).toLocaleDateString("en-PK")}
                  {r.note ? ` · ${r.note}` : ""}
                </p>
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

            {diffs.length > 0 ? (
              <div className="rounded-lg border border-slate-100 overflow-x-auto">
                <table className="w-full text-xs min-w-[420px]">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="text-left px-3 py-1.5 font-semibold">
                        Field
                      </th>
                      <th className="text-left px-3 py-1.5 font-semibold">
                        Current
                      </th>
                      <th className="text-left px-3 py-1.5 font-semibold">
                        Requested
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {diffs.map((d) => (
                      <tr key={d.key}>
                        <td className="px-3 py-1.5 font-medium text-slate-700">
                          {d.label}
                        </td>
                        <td className="px-3 py-1.5 text-slate-500">{d.from}</td>
                        <td className="px-3 py-1.5 font-semibold text-slate-800">
                          {d.to}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500">No field diffs</p>
            )}

            {r.status === "PENDING" && showReview && (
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
                    Approve & apply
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
          </div>
        );
      })}
    </div>
  );
}
