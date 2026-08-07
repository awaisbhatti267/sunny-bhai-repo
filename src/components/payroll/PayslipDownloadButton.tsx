"use client";

import { Download } from "lucide-react";

export function PayslipDownloadButton({ title }: { title?: string }) {
  const print = () => {
    const prev = document.title;
    if (title) document.title = title;
    window.print();
    document.title = prev;
  };

  return (
    <button
      type="button"
      onClick={print}
      className="flex items-center gap-1.5 text-sm border border-slate-200 bg-white text-slate-700 px-4 py-2 rounded-lg hover:bg-slate-50 print:hidden"
    >
      <Download className="w-4 h-4" /> Download / Print
    </button>
  );
}
