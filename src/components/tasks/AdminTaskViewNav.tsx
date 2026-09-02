"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type AdminNavDept = { id: string; name: string; code: string };
export type AdminNavEmployee = {
  id: string;
  firstName: string;
  lastName: string;
  empCode: string;
  departmentId: string;
  departmentName: string;
  positionTitle: string;
  role: string;
};

const ROLE_OPTIONS: { value: string; label: string }[] = [
  { value: "HR_MANAGER", label: "HR Manager / Head of HR" },
  { value: "HR", label: "HR" },
  { value: "DEPT_HEAD", label: "Dept. Head" },
  { value: "COMPANY_PM", label: "Company PM" },
  { value: "EMPLOYEE", label: "Employee" },
  { value: "RECRUITER", label: "Recruiter" },
  { value: "FINANCE", label: "Finance" },
];

type Props = {
  departments: AdminNavDept[];
  employees: AdminNavEmployee[];
  from?: string;
  to?: string;
  activeLabel: string;
  view?: string;
  role?: string;
  departmentId?: string;
  position?: string;
  assigneeId?: string;
};

function buildHref(opts: {
  from?: string;
  to?: string;
  view?: string;
  role?: string;
  departmentId?: string;
  position?: string;
  assigneeId?: string;
}) {
  const params = new URLSearchParams();
  if (opts.from) params.set("from", opts.from);
  if (opts.to) params.set("to", opts.to);
  // Default (no view) = My tasks. Explicit view=all = company board.
  if (opts.view) params.set("view", opts.view);
  if (opts.role) params.set("role", opts.role);
  if (opts.departmentId) params.set("departmentId", opts.departmentId);
  if (opts.position) params.set("position", opts.position);
  if (opts.assigneeId) params.set("assigneeId", opts.assigneeId);
  const qs = params.toString();
  return qs ? `/dashboard/tasks?${qs}` : "/dashboard/tasks";
}

export function AdminTaskViewNav({
  departments,
  employees,
  from,
  to,
  activeLabel,
  view,
  role,
  departmentId,
  position,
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

  const filteredEmployees = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return employees.slice(0, 12);
    return employees
      .filter((e) => {
        const hay =
          `${e.firstName} ${e.lastName} ${e.empCode} ${e.departmentName} ${e.positionTitle} ${e.role}`.toLowerCase();
        return hay.includes(s);
      })
      .slice(0, 20);
  }, [employees, q]);

  function go(next: {
    view?: string;
    role?: string;
    departmentId?: string;
    position?: string;
    assigneeId?: string;
  }) {
    setOpen(false);
    setQ("");
    router.push(
      buildHref({
        from,
        to,
        view: next.view,
        role: next.role,
        departmentId: next.departmentId,
        position: next.position,
        assigneeId: next.assigneeId,
      })
    );
  }

  const isFiltered = !!(
    view === "all" ||
    (view && view !== "mine") ||
    role ||
    departmentId ||
    position ||
    assigneeId
  );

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
              Admin navigate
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
              onClick={() => go({ view: "all" })}
              className="w-full rounded-lg px-2 py-1.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              All company tasks
            </button>
          </div>

          <div className="max-h-[min(70vh,28rem)] overflow-y-auto">
            <div className="border-b border-slate-100 px-3 py-2">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Roles
              </p>
              <ul className="space-y-0.5">
                <li>
                  <button
                    type="button"
                    onClick={() => go({ view: "position", position: "intern" })}
                    className={cn(
                      "w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-50",
                      position === "intern" && "bg-sky-50 font-semibold text-sky-900"
                    )}
                  >
                    Intern
                  </button>
                </li>
                {ROLE_OPTIONS.map((r) => (
                  <li key={r.value}>
                    <button
                      type="button"
                      onClick={() => go({ view: "role", role: r.value })}
                      className={cn(
                        "w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-50",
                        role === r.value && "bg-sky-50 font-semibold text-sky-900"
                      )}
                    >
                      {r.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-b border-slate-100 px-3 py-2">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Departments
              </p>
              <ul className="space-y-0.5">
                {departments.length === 0 ? (
                  <li className="px-2 py-1.5 text-xs text-slate-400">
                    No departments
                  </li>
                ) : (
                  departments.map((d) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        onClick={() =>
                          go({ view: "department", departmentId: d.id })
                        }
                        className={cn(
                          "w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-50",
                          departmentId === d.id &&
                            "bg-sky-50 font-semibold text-sky-900"
                        )}
                      >
                        {d.name}
                        <span className="ml-1 text-[10px] font-medium text-slate-400">
                          {d.code}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="px-3 py-2">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Search employee
              </p>
              <div className="relative mb-2">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Name, code, department…"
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
                {filteredEmployees.length === 0 ? (
                  <li className="px-2 py-2 text-xs text-slate-400">
                    No employees found
                  </li>
                ) : (
                  filteredEmployees.map((e) => (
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
                          {e.positionTitle} · {e.departmentName}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
