"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Submission = {
  id: string;
  notes: string;
  linkUrl: string | null;
  status: string;
  workDate: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
  task: {
    id: string;
    title: string;
    priority: string;
    status: string;
    assigner: { id: string; firstName: string; lastName: string };
  };
};

type Group = {
  employee: {
    id: string;
    firstName: string;
    lastName: string;
    avatar: string | null;
    empCode: string;
    department: { name: string };
  };
  submissions: Submission[];
  pending: number;
  accepted: number;
  changes: number;
};

export function DailyTeamCards({ initialDate }: { initialDate: string }) {
  const [date, setDate] = useState(initialDate);
  const [groups, setGroups] = useState<Group[]>([]);
  const [totals, setTotals] = useState({
    employees: 0,
    submissions: 0,
    pending: 0,
    accepted: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [actingId, setActingId] = useState<string | null>(null);

  const load = useCallback(async (d: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/tasks/daily?date=${encodeURIComponent(d)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setGroups(data.groups || []);
      setTotals(
        data.totals || {
          employees: 0,
          submissions: 0,
          pending: 0,
          accepted: 0,
        }
      );
      // Auto-expand employees with pending
      const open = new Set<string>();
      for (const g of data.groups || []) {
        if (g.pending > 0) open.add(g.employee.id);
      }
      setOpenIds(open);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
      setGroups([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(date);
  }, [date, load]);

  function toggle(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function review(
    submissionId: string,
    action: "ACCEPT" | "CHANGES"
  ) {
    let reviewNote: string | null = null;
    if (action === "CHANGES") {
      const note = window.prompt("What should they change?");
      if (note === null) return;
      reviewNote = note || "Please revise and resubmit";
    }
    setActingId(submissionId);
    setError("");
    try {
      const res = await fetch(`/api/tasks/submissions/${submissionId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reviewNote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      await load(date);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setActingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Daily Team Cards</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Review work your team submitted today — Accept or request changes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />
          <button
            type="button"
            onClick={() => void load(date)}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="Refresh"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </button>
          <Link
            href="/dashboard/tasks"
            className="text-sm text-slate-600 hover:text-sky-700 px-3 py-2"
          >
            ← Board
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "People", value: totals.employees, cls: "text-slate-800" },
          { label: "Submissions", value: totals.submissions, cls: "text-slate-800" },
          { label: "Pending", value: totals.pending, cls: "text-amber-700" },
          { label: "Accepted", value: totals.accepted, cls: "text-sky-700" },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3"
          >
            <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">
              {s.label}
            </p>
            <p className={cn("text-2xl font-bold mt-0.5", s.cls)}>{s.value}</p>
          </div>
        ))}
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      {loading ? (
        <div className="h-40 rounded-2xl bg-slate-100 animate-pulse" />
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <CheckCircle2 className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-600">
            No submissions for this day
          </p>
          <p className="text-xs text-slate-400 mt-1">
            When employees submit work, their cards appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {groups.map((g) => {
            const open = openIds.has(g.employee.id);
            const initials =
              (g.employee.firstName[0] || "") + (g.employee.lastName[0] || "");
            return (
              <div
                key={g.employee.id}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => toggle(g.employee.id)}
                  className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50/80"
                >
                  <div className="h-11 w-11 rounded-full bg-gradient-to-br from-sky-400 to-sky-600 text-white flex items-center justify-center text-sm font-bold shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {g.employee.firstName} {g.employee.lastName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {g.employee.department.name} · {g.employee.empCode}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {g.pending > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        {g.pending} pending
                      </span>
                    )}
                    {g.accepted > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
                        {g.accepted} done
                      </span>
                    )}
                    {open ? (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {open && (
                  <div className="border-t border-slate-100 px-4 py-3 space-y-3 bg-[#f8fafc]">
                    {g.submissions.map((s) => (
                      <div
                        key={s.id}
                        className={cn(
                          "rounded-xl border bg-white p-3.5",
                          s.status === "ACCEPTED"
                            ? "border-sky-200"
                            : s.status === "PENDING"
                              ? "border-amber-200"
                              : "border-orange-200"
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={cn(
                              "h-9 w-9 rounded-full flex items-center justify-center shrink-0 border-2",
                              s.status === "ACCEPTED"
                                ? "bg-sky-500 border-sky-400 text-white"
                                : "bg-white border-slate-200 text-slate-400"
                            )}
                          >
                            <CheckCircle2 className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/dashboard/tasks/${s.task.id}`}
                              className="text-sm font-semibold text-slate-800 hover:text-sky-700"
                            >
                              {s.task.title}
                            </Link>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {s.status.replace(/_/g, " ")} ·{" "}
                              {new Date(s.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                            <p className="text-sm text-slate-600 mt-2 whitespace-pre-wrap">
                              {s.notes}
                            </p>
                            {s.linkUrl && (
                              <a
                                href={s.linkUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-sky-700 font-medium mt-2 hover:underline"
                              >
                                <ExternalLink className="h-3 w-3" />
                                Open link
                              </a>
                            )}
                            {s.reviewNote && (
                              <p className="text-xs text-slate-500 mt-2">
                                Note: {s.reviewNote}
                              </p>
                            )}
                            {s.status === "PENDING" && (
                              <div className="flex flex-wrap gap-2 mt-3">
                                <button
                                  type="button"
                                  disabled={actingId === s.id}
                                  onClick={() => void review(s.id, "ACCEPT")}
                                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
                                >
                                  Accept
                                </button>
                                <button
                                  type="button"
                                  disabled={actingId === s.id}
                                  onClick={() => void review(s.id, "CHANGES")}
                                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-50"
                                >
                                  Request changes
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
