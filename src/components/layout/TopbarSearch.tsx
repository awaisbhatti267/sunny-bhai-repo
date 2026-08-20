"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Topbar search — submit on Enter (avoids yanking away mid-type on other pages). */
export function TopbarSearch() {
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/dashboard/employees?q=${encodeURIComponent(q)}`);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (mobileOpen) inputRef.current?.focus();
  }, [mobileOpen]);

  return (
    <>
      <form onSubmit={handleSubmit} className="relative hidden md:block">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search employees…"
          className="pl-9 pr-4 py-2 w-full max-w-xs lg:w-64 bg-slate-100 border-0 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="Search employees"
        />
      </form>

      <div className="md:hidden flex items-center min-w-0">
        <button
          type="button"
          className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          aria-label="Search employees"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          <Search className="w-5 h-5" />
        </button>
        <div
          className={cn(
            "fixed left-0 right-0 top-14 z-40 border-b border-slate-200 bg-white px-3 py-2 shadow-sm transition-all",
            mobileOpen ? "block" : "hidden"
          )}
        >
          <form onSubmit={handleSubmit} className="relative flex items-center gap-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search employees…"
              className="pl-9 pr-10 py-2.5 w-full bg-slate-100 border-0 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="Search employees"
            />
            <button
              type="button"
              className="absolute right-2 min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600"
              aria-label="Close search"
              onClick={() => setMobileOpen(false)}
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
