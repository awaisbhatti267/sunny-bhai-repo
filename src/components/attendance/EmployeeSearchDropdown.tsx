"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";

type EmployeeOption = {
  id: string;
  firstName: string;
  lastName: string;
  empCode: string;
};

export function EmployeeSearchDropdown({
  employees,
  selectedEmployeeId,
}: {
  employees: EmployeeOption[];
  selectedEmployeeId: string | null;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const selected = employees.find((emp) => emp.id === selectedEmployeeId) ?? null;
  const [query, setQuery] = useState(selected ? `${selected.firstName} ${selected.lastName}` : "");
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(selectedEmployeeId);

  useEffect(() => {
    const nextSelected = employees.find((emp) => emp.id === selectedEmployeeId) ?? null;
    setSelectedId(selectedEmployeeId);
    setQuery(nextSelected ? `${nextSelected.firstName} ${nextSelected.lastName}` : "");
  }, [employees, selectedEmployeeId]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const filteredEmployees = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return employees.slice(0, 20);
    }

    return employees.filter((employee) => {
      const haystack = `${employee.firstName} ${employee.lastName} ${employee.empCode}`.toLowerCase();
      return haystack.includes(q);
    }).slice(0, 20);
  }, [employees, query]);

  return (
    <div ref={wrapperRef} className="relative flex flex-col min-w-[220px] xl:flex-1">
      <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Employee</label>

      <div className="relative mt-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            if (!next.trim()) {
              setSelectedId(null);
            }
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search employee by name"
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="Search employee by name"
        />

        {selectedId && (
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setQuery("");
              setOpen(true);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Clear selected employee"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <input type="hidden" name="employeeId" value={selectedId ?? "all"} />

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-20 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="max-h-72 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setQuery("");
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm transition hover:bg-slate-50 ${!selectedId ? "bg-blue-50 text-blue-700" : "text-slate-700"}`}
            >
              <span>All employees</span>
            </button>

            {filteredEmployees.length === 0 ? (
              <div className="px-3 py-3 text-sm text-slate-500">No employee found</div>
            ) : (
              filteredEmployees.map((employee) => {
                const isActive = selectedId === employee.id;
                return (
                  <button
                    key={employee.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(employee.id);
                      setQuery(`${employee.firstName} ${employee.lastName}`);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 border-t border-slate-100 px-3 py-2.5 text-left transition hover:bg-slate-50 ${isActive ? "bg-blue-50" : ""}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-800">
                        {employee.firstName} {employee.lastName}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">{employee.empCode}</div>
                    </div>
                    {isActive && <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-700">Selected</span>}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

    </div>
  );
}
