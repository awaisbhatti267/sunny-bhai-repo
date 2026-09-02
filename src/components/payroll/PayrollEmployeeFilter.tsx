"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export function PayrollEmployeeFilter({
  employees,
  selectedEmployeeId,
  initialSearch,
}: {
  employees: Array<{ id: string; firstName: string; lastName: string; empCode: string }>;
  selectedEmployeeId?: string;
  initialSearch?: string;
}) {
  const [query, setQuery] = useState(initialSearch ?? "");
  const [isOpen, setIsOpen] = useState(false);
  const searchParams = useSearchParams();
  const router = useRouter();

  // Update query when selectedEmployeeId changes externally
  const selectedEmployee = useMemo(() => {
    return employees.find((emp) => emp.id === selectedEmployeeId);
  }, [employees, selectedEmployeeId]);

  const orderedEmployees = useMemo(() => {
    const remaining = employees.filter((emp) => emp.id !== selectedEmployeeId);
    return selectedEmployee ? [selectedEmployee, ...remaining] : remaining;
  }, [employees, selectedEmployeeId, selectedEmployee]);

  const filteredEmployees = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (emp: (typeof employees)[number]) => {
      const label = `${emp.firstName} ${emp.lastName} ${emp.empCode}`.toLowerCase();
      return label.includes(q);
    };

    if (!q) return orderedEmployees;
    return orderedEmployees.filter(match);
  }, [orderedEmployees, query]);

  const handleSelectEmployee = (empId: string, nextQuery?: string) => {
    const normalizedQuery = (nextQuery ?? query).trim();
    const params = new URLSearchParams(searchParams.toString());

    if (empId) {
      params.set("employeeId", empId);
    } else {
      params.delete("employeeId");
    }

    params.set("page", "1");

    if (normalizedQuery) {
      params.set("employeeSearch", normalizedQuery);
    } else {
      params.delete("employeeSearch");
    }

    setQuery(normalizedQuery);
    router.push(`/dashboard/payroll?${params.toString()}`);
    setIsOpen(false);
  };

  return (
    <div className="relative min-w-[290px]">
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setTimeout(() => setIsOpen(false), 150)}
          placeholder="Search employee"
          className="w-full rounded-xl border-0 bg-transparent px-3 py-2.5 text-sm text-slate-700 outline-none placeholder:text-slate-400"
        />

        {isOpen && (
          <div className="border-t border-slate-100 bg-white">
            <div className="max-h-72 overflow-auto rounded-b-xl">
              <button
                type="button"
                className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-slate-50 ${!selectedEmployeeId ? "bg-blue-50 text-blue-700" : "text-slate-700"}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  handleSelectEmployee("", "");
                }}
              >
                <span>All employees</span>
                {!selectedEmployeeId && <span className="text-[10px] font-semibold uppercase tracking-wide">Selected</span>}
              </button>

              {filteredEmployees.map((emp) => {
                const isSelected = emp.id === selectedEmployeeId;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-slate-50 ${isSelected ? "bg-blue-50 text-blue-700" : "text-slate-700"}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      handleSelectEmployee(emp.id, `${emp.firstName} ${emp.lastName}`);
                    }}
                  >
                    <span className="truncate">
                      {emp.firstName} {emp.lastName}
                    </span>
                    <span className="shrink-0 text-[10px] font-medium text-slate-500">{emp.empCode}</span>
                  </button>
                );
              })}

              {!filteredEmployees.length && (
                <div className="px-3 py-3 text-sm text-slate-500">No employee found</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
