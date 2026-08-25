"use client";

import { useEffect } from "react";

/** Opens print/download dialog once when arriving via ?download=1 after HR approve. */
export function AutoDownloadTrigger({ title }: { title: string }) {
  useEffect(() => {
    const prev = document.title;
    document.title = title;
    const t = window.setTimeout(() => {
      window.print();
      document.title = prev;
    }, 400);
    return () => window.clearTimeout(t);
  }, [title]);

  return (
    <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2 print:hidden">
      Opening download / print dialog…
    </p>
  );
}
