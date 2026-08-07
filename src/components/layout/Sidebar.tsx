"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { canAccessPath } from "@/lib/rbac";
import {
  LayoutDashboard, Users, Clock, Calendar, DollarSign, BarChart3,
  GraduationCap, Receipt, HelpCircle, Plane, UserMinus, FileText,
  Bell, TrendingUp, UserPlus, Settings, ChevronLeft, ChevronRight,
  Map, CheckSquare
} from "lucide-react";
import { useMemo, useState } from "react";
import Image from "next/image";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard",             label: "Dashboard",         icon: LayoutDashboard },
    ],
  },
  {
    label: "Workforce",
    items: [
      { href: "/dashboard/manpower",    label: "Manpower Planning", icon: Map },
      { href: "/dashboard/recruitment", label: "Recruitment",       icon: UserPlus },
      { href: "/dashboard/onboarding",  label: "Onboarding",        icon: TrendingUp },
      { href: "/dashboard/employees",   label: "Employees",         icon: Users },
    ],
  },
  {
    label: "Time & Pay",
    items: [
      { href: "/dashboard/attendance",  label: "Attendance",        icon: Clock },
      { href: "/dashboard/leave",       label: "Leave",             icon: Calendar },
      { href: "/dashboard/payroll",     label: "Payroll",           icon: DollarSign },
    ],
  },
  {
    label: "Development",
    items: [
      { href: "/dashboard/performance", label: "Performance",       icon: BarChart3 },
      { href: "/dashboard/training",    label: "Training",          icon: GraduationCap },
      { href: "/dashboard/tasks",       label: "Tasks",             icon: CheckSquare },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/dashboard/expense",     label: "Expenses",          icon: Receipt },
      { href: "/dashboard/travel",      label: "Travel",            icon: Plane },
      { href: "/dashboard/helpdesk",    label: "Help Desk",         icon: HelpCircle },
      { href: "/dashboard/hr-letters",  label: "HR Letters",        icon: FileText },
      { href: "/dashboard/separation",  label: "Separation",        icon: UserMinus },
    ],
  },
  {
    label: "Admin",
    items: [
      { href: "/dashboard/alerts",      label: "Alerts",            icon: Bell },
      { href: "/dashboard/reports",     label: "Reports",           icon: BarChart3 },
      { href: "/dashboard/settings",    label: "Settings",          icon: Settings },
    ],
  },
];

type SidebarProps = {
  companyName?: string;
  companyLogo?: string | null;
  role?: string;
};

export function Sidebar({
  companyName = "WorkNest",
  companyLogo = null,
  role = "EMPLOYEE",
}: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  const groups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => canAccessPath(role, item.href)),
      })).filter((group) => group.items.length > 0),
    [role]
  );

  const initials = companyName
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <aside
      className={cn(
        "relative flex flex-col h-screen sticky top-0 transition-all duration-300 select-none",
        "bg-[#0f172a] border-r border-white/5",
        collapsed ? "w-16" : "w-60"
      )}
    >
      <div
        className={cn(
          "flex items-center gap-3 border-b border-white/5 py-4",
          collapsed ? "justify-center px-3" : "px-4"
        )}
      >
        <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg overflow-hidden bg-blue-600 shadow-blue-600/30">
          {companyLogo ? (
            <Image
              src={companyLogo}
              alt={companyName}
              width={32}
              height={32}
              className="w-full h-full object-cover"
              unoptimized
            />
          ) : (
            <span className="text-white font-bold text-xs">{initials}</span>
          )}
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="font-bold text-sm text-white leading-tight truncate">
              {companyName}
            </p>
            <p className="text-[10px] text-slate-500 font-medium">HR Management</p>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4 scrollbar-thin">
        {groups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider px-2 mb-1">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-all group",
                      isActive
                        ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                        : "text-slate-400 hover:bg-white/5 hover:text-slate-100",
                      collapsed && "justify-center px-2"
                    )}
                  >
                    <item.icon
                      className={cn(
                        "w-4 h-4 flex-shrink-0",
                        isActive
                          ? "text-white"
                          : "text-slate-500 group-hover:text-slate-300"
                      )}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {isActive && !collapsed && (
                      <div className="ml-auto w-1 h-4 bg-white/40 rounded-full" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-16 bg-[#0f172a] border border-white/10 rounded-full w-6 h-6 flex items-center justify-center text-slate-500 hover:text-white hover:border-blue-500 transition-all z-10 shadow-md"
      >
        {collapsed ? (
          <ChevronRight className="w-3 h-3" />
        ) : (
          <ChevronLeft className="w-3 h-3" />
        )}
      </button>

      {!collapsed && (
        <div className="px-4 py-3 border-t border-white/5">
          <p className="text-[10px] text-slate-600 text-center truncate">
            {companyName} · Powered by WorkNest
          </p>
        </div>
      )}
    </aside>
  );
}
