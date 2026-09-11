"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";
import { usePendingInbox } from "@/hooks/usePendingInbox";
import { useUserInbox } from "@/hooks/useUserInbox";

function relativeTime(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "Just now";
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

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
  const {
    unreadCount,
    notifications,
    loading: inboxLoading,
    refresh: refreshInbox,
    markAllRead,
  } = useUserInbox();

  const badge = unseenTotal + unreadCount;
  const busy = loading || inboxLoading;
  const empty = items.length === 0 && notifications.length === 0;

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
          void refreshInbox();
          if (next) {
            markAllSeen();
            void markAllRead();
          }
        }}
        className="relative inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        title="Notifications"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {badge > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Notifications
              </p>
              <p className="text-[11px] text-slate-500">
                {busy
                  ? "Refreshing…"
                  : unreadCount > 0
                    ? `${unreadCount} new`
                    : total > 0
                      ? `${total} pending`
                      : "You're up to date"}
              </p>
            </div>
            <Link
              href={isHr ? "/dashboard/alerts" : "/dashboard/my-payslips"}
              onClick={() => setOpen(false)}
              className="text-[11px] font-semibold text-sky-700 hover:underline"
            >
              {isHr ? "Alerts →" : "Payslips →"}
            </Link>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {empty ? (
              <p className="px-4 py-8 text-center text-sm text-slate-500">
                No notifications
              </p>
            ) : (
              <>
                {notifications.length > 0 && (
                  <ul className="divide-y divide-slate-100">
                    {notifications.map((n) => (
                      <li key={n.id}>
                        {n.href ? (
                          <Link
                            href={n.href}
                            onClick={() => setOpen(false)}
                            className="block px-4 py-3 transition-colors hover:bg-slate-50"
                          >
                            <InboxRow item={n} />
                          </Link>
                        ) : (
                          <div className="px-4 py-3">
                            <InboxRow item={n} />
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {items.length > 0 && (
                  <ul
                    className={`divide-y divide-slate-100 ${
                      notifications.length > 0
                        ? "border-t border-slate-100"
                        : ""
                    }`}
                  >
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
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function InboxRow({
  item,
}: {
  item: {
    title: string;
    message: string;
    createdAt: string;
    readAt: string | null;
  };
}) {
  return (
    <div className="flex gap-3">
      <span
        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
          item.readAt ? "bg-slate-300" : "bg-emerald-500"
        }`}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800">{item.title}</p>
        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
          {item.message}
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          {relativeTime(item.createdAt)}
        </p>
      </div>
    </div>
  );
}
