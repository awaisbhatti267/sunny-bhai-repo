"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Moon, Settings, Bell, ChevronDown, Menu, LogOut } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";

interface TopbarProps {
  userName?: string;
  userRole?: string;
  userAvatar?: string | null;
  userId?: string;
  onMobileMenuToggle: () => void;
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

export function NewTopbar({
  userName = "User",
  userRole = "EMPLOYEE",
  userAvatar,
  onMobileMenuToggle,
}: TopbarProps) {
  const [searchValue, setSearchValue] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const initials = userName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className="h-14 bg-white border-b border-gray-100 flex items-center gap-3 px-4 lg:px-6 sticky top-0 z-30">
      {/* Mobile hamburger */}
      <button
        type="button"
        onClick={onMobileMenuToggle}
        className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100"
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Search */}
      <div className="flex-1 max-w-sm">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search employees, tasks, requests..."
            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-9 pr-4 py-2 text-sm text-gray-700 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
          />
          {/* Keyboard shortcut hint */}
          <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-0.5">
            <kbd className="text-[10px] text-gray-400 bg-gray-100 border border-gray-200 rounded px-1 py-0.5">⌘</kbd>
            <kbd className="text-[10px] text-gray-400 bg-gray-100 border border-gray-200 rounded px-1 py-0.5">K</kbd>
          </div>
        </div>
      </div>

      {/* Right side icons */}
      <div className="flex items-center gap-1 ml-auto">

        {/* Dark mode toggle (UI only) */}
        <button
          type="button"
          className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          aria-label="Toggle dark mode"
        >
          <Moon className="w-4.5 h-4.5" />
        </button>

        {/* Settings */}
        <Link
          href="/dashboard/settings"
          className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          aria-label="Settings"
        >
          <Settings className="w-4.5 h-4.5" />
        </Link>

        {/* Notifications */}
        <button
          type="button"
          className="relative p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          aria-label="Notifications"
        >
          <Bell className="w-4.5 h-4.5" />
          {/* Badge */}
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
        </button>

        {/* Divider */}
        <div className="w-px h-6 bg-gray-200 mx-1" />

        {/* User profile dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-xl hover:bg-gray-50 transition-colors"
          >
            {/* Avatar */}
            {userAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={userAvatar}
                alt={userName}
                className="w-8 h-8 rounded-full object-cover ring-2 ring-[#FFB900]/30"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#FFB900] flex items-center justify-center text-white text-xs font-bold ring-2 ring-[#FFB900]/30">
                {initials}
              </div>
            )}
            {/* Name & role */}
            <div className="hidden sm:block text-left min-w-0">
              <p className="text-sm font-semibold text-gray-800 leading-tight truncate max-w-28">
                {userName}
              </p>
              <p className="text-xs text-green-600 font-medium leading-tight">
                Active
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 hidden sm:block" />
          </button>

          {/* Dropdown */}
          {dropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setDropdownOpen(false)}
              />
              <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-xl shadow-lg border border-gray-100 z-20 overflow-hidden">
                {/* User info */}
                <div className="px-4 py-3 border-b border-gray-100">
                  <p className="text-sm font-semibold text-gray-800">{userName}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {ROLE_LABELS[userRole] ?? userRole}
                  </p>
                </div>
                {/* Links */}
                <div className="py-1">
                  <Link
                    href="/dashboard/profile"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    My Profile
                  </Link>
                  <Link
                    href="/dashboard/settings"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    Settings
                  </Link>
                </div>
                {/* Logout */}
                <div className="border-t border-gray-100 py-1">
                  <form action={logoutAction}>
                    <button
                      type="submit"
                      className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </form>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}


