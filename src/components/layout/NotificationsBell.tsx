"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";
import { usePendingInbox } from "@/hooks/usePendingInbox";

export function NotificationsBell({ userRole }: { userRole: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const isHr = hasAnyRole(userRole, HR_ROLES);
  const { total, items, loading, refresh } = usePendingInbox();

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          void refresh();
        }}
        className="relative min-h-10 min-w-10 inline-flex items-center justify-center p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
        title="Approvals & requests"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {total > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-[1.125rem] h-[1.125rem] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
            {total > 99 ? "99+" : total}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Approvals & requests
              </p>
              <p className="text-[11px] text-slate-500">
                {loading ? "Refreshing…" : `${total} pending`}
              </p>
            </div>
            {isHr && (
              <Link
                href="/dashboard/alerts"
                onClick={() => setOpen(false)}
                className="text-[11px] font-semibold text-sky-700 hover:underline"
              >
                HR Alerts →
              </Link>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 ? (
              <p className="text-sm text-slate-500 px-4 py-8 text-center">
                No pending requests
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {items.map((item) => (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                    >
                      <span className="min-w-[1.5rem] h-6 px-1.5 rounded-full bg-blue-500 text-white text-xs font-bold flex items-center justify-center">
                        {item.count > 99 ? "99+" : item.count}
                      </span>
                      <span className="flex-1 text-sm text-slate-800 font-medium">
                        {item.label}
                      </span>
                      <span className="text-xs text-slate-400">View →</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
