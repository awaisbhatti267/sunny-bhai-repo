"use client";

import { LogOut, Menu, Settings } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import Link from "next/link";
import { TopbarSearch } from "./TopbarSearch";
import { TopbarAvatar } from "./TopbarAvatar";
import { NotificationsBell } from "./NotificationsBell";
import { useShellNav } from "./ShellNavContext";

interface TopbarProps {
  userName?: string;
  userRole?: string;
  userAvatar?: string | null;
  userId?: string;
}

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  HR_MANAGER: "HR Manager",
  HR: "HR",
  DEPT_HEAD: "Dept. Head",
  EMPLOYEE: "Employee",
  GENERAL_MANAGER: "General Manager",
  RECRUITER: "Recruiter",
  FINANCE: "Finance Officer",
};

const ROLE_COLORS: Record<string, string> = {
  SUPER_ADMIN: "bg-purple-100 text-purple-700",
  HR_MANAGER: "bg-blue-100 text-blue-700",
  HR: "bg-sky-100 text-sky-700",
  DEPT_HEAD: "bg-cyan-100 text-cyan-700",
  EMPLOYEE: "bg-green-100 text-green-700",
  RECRUITER: "bg-orange-100 text-orange-700",
  FINANCE: "bg-yellow-100 text-yellow-700",
};

export function Topbar({
  userName = "User",
  userRole = "EMPLOYEE",
  userAvatar,
  userId,
}: TopbarProps) {
  const { mobileOpen, toggleMobile } = useShellNav();

  return (
    <header className="no-print h-14 bg-white border-b border-slate-200 flex items-center gap-2 sm:gap-3 px-3 sm:px-4 lg:px-6 sticky top-0 z-30 shadow-sm shadow-slate-100 print:hidden">
      <button
        type="button"
        className="lg:hidden min-h-10 min-w-10 inline-flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary-ring)]"
        aria-label="Open navigation"
        aria-expanded={mobileOpen}
        aria-controls="app-sidebar"
        onClick={toggleMobile}
      >
        <Menu className="w-5 h-5" />
      </button>

      <div className="flex-1 min-w-0 max-w-md">
        <TopbarSearch />
      </div>

      <div className="flex items-center gap-1 sm:gap-2 ml-auto flex-shrink-0">
        <NotificationsBell userRole={userRole} userId={userId} />

        <Link
          href="/dashboard/settings"
          className="min-h-10 min-w-10 inline-flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
          aria-label="Settings"
          title="Settings"
        >
          <Settings className="w-5 h-5" />
        </Link>

        <div className="w-px h-6 bg-slate-200 mx-0.5 hidden sm:block" />

        <div className="flex items-center gap-2">
          <TopbarAvatar userName={userName} userAvatar={userAvatar} />

          <Link
            href="/dashboard/profile"
            className="hidden sm:block min-w-0 rounded-lg px-2 py-1 hover:bg-slate-50"
            title="My Profile"
          >
            <p className="text-sm font-semibold text-slate-800 leading-tight truncate max-w-28 lg:max-w-32">
              {userName}
            </p>
            <span
              className={`text-xs px-1.5 py-0.5 rounded-md font-medium ${ROLE_COLORS[userRole] ?? "bg-slate-100 text-slate-600"}`}
            >
              {ROLE_LABELS[userRole] ?? userRole}
            </span>
          </Link>

          <form action={logoutAction}>
            <button
              type="submit"
              className="min-h-10 min-w-10 inline-flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors"
              title="Sign Out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
