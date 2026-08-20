"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Search } from "lucide-react";
import { EmployeeResetPasswordButton } from "@/components/employees/EmployeeResetPasswordButton";

type EmpRow = {
  id: string;
  empCode: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
  role: string;
};

export function PasswordResetsPanel({ employees }: { employees: EmpRow[] }) {
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return employees;
    return employees.filter(
      (e) =>
        e.email.toLowerCase().includes(s) ||
        e.empCode.toLowerCase().includes(s) ||
        `${e.firstName} ${e.lastName}`.toLowerCase().includes(s)
    );
  }, [employees, q]);

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/settings"
          className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-amber-600" />
            Reset employee passwords
          </h1>
          <p className="text-sm text-slate-500">
            Generate a new temporary password for any employee login. Shown once
            — copy and share securely.
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, email, or emp code…"
          className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <p className="text-sm text-slate-500 px-4 py-8 text-center">
            No employees match.
          </p>
        ) : (
          filtered.map((e) => (
            <div
              key={e.id}
              className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-800 truncate">
                  {e.firstName} {e.lastName}
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    {e.empCode}
                  </span>
                </p>
                <p className="text-xs text-slate-500 truncate">{e.email}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {e.role.replace(/_/g, " ")} · {e.status}
                </p>
              </div>
              <EmployeeResetPasswordButton
                employeeId={e.id}
                employeeLabel={`${e.firstName} ${e.lastName} (${e.email})`}
                variant="full"
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
