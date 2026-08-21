"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";
import { usePendingInbox } from "@/hooks/usePendingInbox";

export function NotificationsBell({
  userRole,
  userId,
}: {
  userRole: string;
  userId?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const isHr = hasAnyRole(userRole, HR_ROLES);
  const {
    total,
    items,
    loading,
    refresh,
    unseenTotal,
    markAllSeen,
  } = usePendingInbox(userId || "default");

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
          const next = !open;
          setOpen(next);
          void refresh();
          // Opening the inbox marks current pending as seen → badge clears
          if (next) markAllSeen();
        }}
        className="relative inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        title="Approvals & requests"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unseenTotal > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unseenTotal > 99 ? "99+" : unseenTotal}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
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
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                No pending requests
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {items.map((item) => (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      onClick={() => {
                        setOpen(false);
                        markAllSeen();
                      }}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50"
                    >
                      <span className="flex h-6 min-w-[1.5rem] items-center justify-center rounded-full bg-blue-500 px-1.5 text-xs font-bold text-white">
                        {item.count > 99 ? "99+" : item.count}
                      </span>
                      <span className="flex-1 text-sm font-medium text-slate-800">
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
