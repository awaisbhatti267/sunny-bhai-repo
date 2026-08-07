"use client";

import { Download } from "lucide-react";

export function BankExportButton({
  month,
  year,
}: {
  month: number;
  year: number;
}) {
  return (
    <a
      href={`/api/payroll/bank-export?month=${month}&year=${year}`}
      className="inline-flex items-center gap-1.5 text-sm border border-slate-200 bg-white text-slate-700 rounded-xl px-3 py-2 hover:bg-slate-50"
    >
      <Download className="w-4 h-4" /> Bank CSV
    </a>
  );
}
