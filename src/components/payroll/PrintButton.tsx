"use client";
import { Printer } from "lucide-react";

export function PrintButton({ title }: { title?: string }) {
  const handlePrint = () => {
    const prev = document.title;
    if (title) document.title = title;
    window.print();
    if (title) document.title = prev;
  };

  return (
    <button
      onClick={handlePrint}
      className="flex items-center gap-1.5 text-sm bg-slate-800 text-white px-4 py-2 rounded-lg hover:bg-slate-700 print:hidden"
    >
      <Printer className="w-4 h-4" /> Print / PDF
    </button>
  );
}
