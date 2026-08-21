"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type TeamNavEmployee = {
  id: string;
  firstName: string;
  lastName: string;
  empCode: string;
  positionTitle: string;
};

type Props = {
  teamEmployees: TeamNavEmployee[];
  myEmployeeId: string | null;
  from?: string;
  to?: string;
  activeLabel: string;
  view?: string;
  assigneeId?: string;
};

function buildHref(opts: {
  from?: string;
  to?: string;
  view?: string;
  assigneeId?: string;
}) {
  const params = new URLSearchParams();
  if (opts.from) params.set("from", opts.from);
  if (opts.to) params.set("to", opts.to);
  if (opts.view) params.set("view", opts.view);
  if (opts.assigneeId) params.set("assigneeId", opts.assigneeId);
  const qs = params.toString();
  return qs ? `/dashboard/tasks?${qs}` : "/dashboard/tasks";
}

/** PM / Team Leader: navigate own tasks or a direct-report's board. */
export function TeamTaskViewNav({
  teamEmployees,
  myEmployeeId,
  from,
  to,
  activeLabel,
  view,
  assigneeId,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const reports = useMemo(
    () =>
      teamEmployees.filter((e) => !myEmployeeId || e.id !== myEmployeeId),
    [teamEmployees, myEmployeeId]
  );

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return reports;
    return reports.filter((e) => {
      const hay =
        `${e.firstName} ${e.lastName} ${e.empCode} ${e.positionTitle}`.toLowerCase();
      return hay.includes(s);
    });
  }, [reports, q]);

  function go(next: { view?: string; assigneeId?: string }) {
    setOpen(false);
    setQ("");
    router.push(
      buildHref({
        from,
        to,
        view: next.view,
        assigneeId: next.assigneeId,
      })
    );
  }

  const isFiltered = !!(view === "team" || (view === "employee" && assigneeId));

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition-colors",
          isFiltered
            ? "border-sky-200 bg-sky-50 text-sky-900"
            : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
        )}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span>
          <span className="block text-xl font-bold leading-tight">
            Task Board
          </span>
          <span className="block text-[11px] font-medium text-slate-500">
            Viewing: {activeLabel}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-slate-500 transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-2 w-[min(100vw-2rem,22rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Your team
            </p>
            <button
              type="button"
              onClick={() => go({})}
              className="mt-1 w-full rounded-lg px-2 py-1.5 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              My tasks (default)
            </button>
            <button
              type="button"
              onClick={() => go({ view: "team" })}
              className="w-full rounded-lg px-2 py-1.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              All team tasks
            </button>
          </div>

          <div className="max-h-[min(70vh,28rem)] overflow-y-auto px-3 py-2">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Team members
            </p>
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search team member…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-8 text-sm outline-none focus:border-sky-300 focus:bg-white focus:ring-2 focus:ring-sky-200"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <ul className="space-y-0.5">
              {filtered.length === 0 ? (
                <li className="px-2 py-2 text-xs text-slate-400">
                  No team members under you yet
                </li>
              ) : (
                filtered.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() =>
                        go({ view: "employee", assigneeId: e.id })
                      }
                      className={cn(
                        "w-full rounded-lg px-2 py-1.5 text-left hover:bg-slate-50",
                        assigneeId === e.id &&
                          "bg-sky-50 font-semibold text-sky-900"
                      )}
                    >
                      <span className="block text-sm text-slate-800">
                        {e.firstName} {e.lastName}
                        <span className="ml-1 font-mono text-[10px] text-slate-400">
                          {e.empCode}
                        </span>
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {e.positionTitle}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
