"use client";

import { Bell, LogOut, Settings } from "lucide-react";
import { getInitials } from "@/lib/utils";
import { logoutAction } from "@/app/actions/auth";
import Image from "next/image";
import Link from "next/link";
import { TopbarSearch } from "./TopbarSearch";

interface TopbarProps {
  userName?: string;
  userRole?: string;
  userAvatar?: string | null;
}

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  HR_MANAGER:  "HR Manager",
  DEPT_HEAD:   "Dept. Head",
  EMPLOYEE:    "Employee",
  RECRUITER:   "Recruiter",
  FINANCE:     "Finance Officer",
};

const ROLE_COLORS: Record<string, string> = {
  SUPER_ADMIN: "bg-purple-100 text-purple-700",
  HR_MANAGER:  "bg-blue-100 text-blue-700",
  DEPT_HEAD:   "bg-cyan-100 text-cyan-700",
  EMPLOYEE:    "bg-green-100 text-green-700",
  RECRUITER:   "bg-orange-100 text-orange-700",
  FINANCE:     "bg-yellow-100 text-yellow-700",
};

export function Topbar({ userName = "User", userRole = "EMPLOYEE", userAvatar }: TopbarProps) {
  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center gap-4 px-6 sticky top-0 z-10 shadow-sm shadow-slate-100">
      <div className="flex-1 max-w-sm">
        <TopbarSearch />
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <Link href="/dashboard/alerts" className="relative p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors" title="Notifications">
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white" />
        </Link>

        {/* Settings */}
        <Link href="/dashboard/settings" className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors">
          <Settings className="w-5 h-5" />
        </Link>

        {/* Divider */}
        <div className="w-px h-6 bg-slate-200 mx-1" />

        {/* User info */}
        <div className="flex items-center gap-2.5">
          {/* Avatar */}
          <div className="w-9 h-9 rounded-xl overflow-hidden flex-shrink-0 bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-sm font-bold shadow-sm">
            {userAvatar ? (
              <Image src={userAvatar} alt={userName} width={36} height={36} className="w-full h-full object-cover" />
            ) : (
              <span>{getInitials(userName)}</span>
            )}
          </div>

          {/* Name + role */}
          <div className="hidden sm:block min-w-0">
            <p className="text-sm font-semibold text-slate-800 leading-tight truncate max-w-32">{userName}</p>
            <span className={`text-xs px-1.5 py-0.5 rounded-md font-medium ${ROLE_COLORS[userRole] ?? "bg-slate-100 text-slate-600"}`}>
              {ROLE_LABELS[userRole] ?? userRole}
            </span>
          </div>

          {/* Logout */}
          <button
            onClick={() => logoutAction()}
            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors ml-1"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
