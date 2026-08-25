"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, Filter } from "lucide-react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

type Dept = { id: string; name: string };

/**
 * Employees list filters — search debounced (300ms) so typing doesn't
 * hammer the server on every keystroke. Dept/status apply immediately.
 */
export function EmployeesFilterBar({
  departments,
  initialQ,
  initialDept,
  initialStatus,
  from,
  to,
  canSeeInactive = false,
}: {
  departments: Dept[];
  initialQ: string;
  initialDept?: string;
  initialStatus?: string;
  from?: string;
  to?: string;
  /** HR / Admin can filter INACTIVE & TERMINATED */
  canSeeInactive?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [q, setQ] = useState(initialQ);
  const [dept, setDept] = useState(initialDept ?? "");
  const [status, setStatus] = useState(initialStatus ?? "");
  const debouncedQ = useDebouncedValue(q, 300);

  useEffect(() => {
    setQ(initialQ);
  }, [initialQ]);

  useEffect(() => {
    setDept(initialDept ?? "");
  }, [initialDept]);

  useEffect(() => {
    setStatus(initialStatus ?? "");
  }, [initialStatus]);

  function pushParams(next: {
    q?: string;
    dept?: string;
    status?: string;
  }) {
    const sp = new URLSearchParams(searchParams.toString());
    const apply = (key: string, value: string | undefined) => {
      if (value != null && value !== "") sp.set(key, value);
      else sp.delete(key);
    };
    apply("q", next.q);
    apply("dept", next.dept);
    apply("status", next.status);
    if (from) sp.set("from", from);
    else sp.delete("from");
    if (to) sp.set("to", to);
    else sp.delete("to");
    sp.delete("page");
    const qs = sp.toString();
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname);
    });
  }

  // Debounced search → URL (DB query)
  useEffect(() => {
    const nextQ = debouncedQ.trim();
    const currentQ = (searchParams.get("q") ?? "").trim();
    if (nextQ === currentQ) return;
    pushParams({
      q: nextQ,
      dept: searchParams.get("dept") ?? dept,
      status: searchParams.get("status") ?? status,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: only react to debouncedQ
  }, [debouncedQ]);

  function applySelects(nextDept: string, nextStatus: string) {
    pushParams({
      q: q.trim(),
      dept: nextDept,
      status: nextStatus,
    });
  }

  return (
    <div
      className={`bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 ${
        isPending ? "opacity-80" : ""
      }`}
    >
      <div className="flex flex-wrap gap-3 w-full">
        <div className="relative flex-1 min-w-0 sm:min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, code, email..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Search employees"
          />
        </div>
        <select
          value={dept}
          onChange={(e) => {
            const v = e.target.value;
            setDept(v);
            applySelects(v, status);
          }}
          className="text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          aria-label="Department"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => {
            const v = e.target.value;
            setStatus(v);
            applySelects(dept, v);
          }}
          className="text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          aria-label="Status"
        >
          <option value="">All Status</option>
          {(canSeeInactive
            ? ["ACTIVE", "ON_LEAVE", "INACTIVE", "TERMINATED"]
            : ["ACTIVE", "ON_LEAVE"]
          ).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => applySelects(dept, status)}
          className="flex items-center gap-1.5 text-sm bg-slate-800 text-white rounded-lg px-4 py-2 hover:bg-slate-700"
        >
          <Filter className="w-4 h-4" /> Filter
        </button>
      </div>
    </div>
  );
}
