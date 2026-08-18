"use client";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { Calendar, X } from "lucide-react";

interface Props {
  from?: string;
  to?: string;
  extraParams?: Record<string, string>;
}

export function DateRangeFilter({ from, to, extraParams = {} }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const apply = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const params = new URLSearchParams();
    // carry existing non-date params
    for (const [k, v] of searchParams.entries()) {
      if (k !== "from" && k !== "to") params.set(k, v);
    }
    for (const [k, v] of Object.entries(extraParams)) params.set(k, v);
    const f = fd.get("from") as string;
    const t = fd.get("to") as string;
    if (f) params.set("from", f);
    if (t) params.set("to", t);
    router.push(`${pathname}?${params.toString()}`);
  }, [router, pathname, searchParams, extraParams]);

  const clear = useCallback(() => {
    const params = new URLSearchParams();
    for (const [k, v] of searchParams.entries()) {
      if (k !== "from" && k !== "to") params.set(k, v);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }, [router, pathname, searchParams]);

  const hasFilter = !!(from || to);

  return (
    <form onSubmit={apply} className="flex items-center gap-2 flex-wrap max-w-full">
      <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-2 flex-wrap max-w-full min-w-0">
        <Calendar className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
        <input
          type="date"
          name="from"
          defaultValue={from ?? ""}
          placeholder="From"
          className="text-sm text-slate-700 outline-none w-28 sm:w-32 min-w-0 max-w-full bg-transparent"
        />
        <span className="text-slate-300 text-xs">—</span>
        <input
          type="date"
          name="to"
          defaultValue={to ?? ""}
          placeholder="To"
          className="text-sm text-slate-700 outline-none w-28 sm:w-32 min-w-0 max-w-full bg-transparent"
        />
      </div>
      <button
        type="submit"
        className="text-sm bg-slate-800 text-white rounded-xl px-4 py-2 hover:bg-slate-700 font-medium"
      >
        Apply
      </button>
      {hasFilter && (
        <button
          type="button"
          onClick={clear}
          className="flex items-center gap-1 text-sm text-slate-500 border border-slate-200 bg-white rounded-xl px-3 py-2 hover:bg-slate-50"
        >
          <X className="w-3.5 h-3.5" /> Clear
        </button>
      )}
      {hasFilter && (
        <span className="text-xs text-blue-600 font-medium bg-blue-50 border border-blue-200 px-2 py-1 rounded-lg">
          Filtered
        </span>
      )}
    </form>
  );
}
