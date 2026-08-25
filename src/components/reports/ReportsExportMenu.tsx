"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ChevronDown } from "lucide-react";

const MODULES = [
  { key: "attendance", label: "Attendance" },
  { key: "leave", label: "Leave" },
  { key: "payroll", label: "Payroll" },
  { key: "employees", label: "Employees" },
  { key: "tasks", label: "Tasks" },
  { key: "recruitment", label: "Recruitment" },
  { key: "training", label: "Training" },
  { key: "performance", label: "Performance" },
  { key: "expense", label: "Expenses" },
  { key: "travel", label: "Travel" },
  { key: "separation", label: "Separation" },
  { key: "hr-letters", label: "HR Letters" },
  { key: "alerts", label: "Alerts" },
];

export function ReportsExportMenu({ from, to }: { from?: string; to?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function exportModule(module: string) {
    const params = new URLSearchParams({ module });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    window.open(`/api/export?${params}`, "_blank");
    setOpen(false);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 hover:bg-slate-50"
      >
        <Download className="w-4 h-4" />
        Export Data
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 w-52 bg-white border border-slate-200 rounded-lg shadow-lg z-50 py-1 max-h-72 overflow-y-auto">
          {MODULES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => exportModule(m.key)}
              className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
