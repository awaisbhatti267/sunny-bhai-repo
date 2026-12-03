"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard, Clock, TrendingUp, BarChart3, CheckSquare,
  Receipt, Plane, HelpCircle, MessagesSquare, UserRound,
  ChevronDown, X, ClipboardList, Calendar, Wallet, GraduationCap,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  children?: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
};

/* Employee sidebar items */
const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  {
    href: "/dashboard/attendance",
    label: "Attendance",
    icon: Clock,
    children: [
      { href: "/dashboard/attendance/regularization", label: "Attendance Fixes", icon: ClipboardList },
      { href: "/dashboard/leave", label: "Leave", icon: Calendar },
    ],
  },
  {
    href: "/dashboard/my-earnings",
    label: "Earning",
    icon: TrendingUp,
    children: [
      { href: "/dashboard/my-payslips", label: "My Payslips", icon: Wallet },
    ],
  },
  {
    href: "/dashboard/performance",
    label: "Performance",
    icon: BarChart3,
    children: [
      { href: "/dashboard/training", label: "Training", icon: GraduationCap },
    ],
  },
  { href: "/dashboard/tasks", label: "My Tasks", icon: CheckSquare },
  { href: "/dashboard/expense", label: "Expenses", icon: Receipt },
  { href: "/dashboard/travel", label: "Travel", icon: Plane },
  { href: "/dashboard/helpdesk", label: "Help Desk", icon: HelpCircle },
  { href: "/dashboard/community", label: "Community Group", icon: MessagesSquare },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
];

interface SidebarProps {
  companyName?: string;
  mobileOpen: boolean;
  onClose: () => void;
}

export function NewSidebar({ companyName = "EmpHCM", mobileOpen, onClose }: SidebarProps) {
  const pathname = usePathname();

  /* Track which parent items are expanded */
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    /* Auto-expand if a child is currently active */
    const init: Record<string, boolean> = {};
    NAV_ITEMS.forEach((item) => {
      if (item.children?.some((c) => pathname.startsWith(c.href))) {
        init[item.href] = true;
      }
    });
    return init;
  });

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard" || pathname === "/new-ui/dashboard";
    return pathname === href || pathname.startsWith(href + "/");
  };

  const toggleExpand = (href: string) => {
    setExpanded((prev) => ({ ...prev, [href]: !prev[href] }));
  };

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={onClose} />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full w-56 bg-white border-r border-gray-100 z-50 flex flex-col
          transition-transform duration-300
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0 lg:static lg:z-auto
        `}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#FFB900] flex items-center justify-center shadow-sm shrink-0">
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="12" cy="12" r="3" />
                <circle cx="4"  cy="6"  r="2" />
                <circle cx="20" cy="6"  r="2" />
                <circle cx="4"  cy="18" r="2" />
                <circle cx="20" cy="18" r="2" />
                <line x1="9"  y1="10.5" x2="6"  y2="7.5" />
                <line x1="15" y1="10.5" x2="18" y2="7.5" />
                <line x1="9"  y1="13.5" x2="6"  y2="16.5" />
                <line x1="15" y1="13.5" x2="18" y2="16.5" />
              </svg>
            </div>
            <span className="font-bold text-base text-gray-900 tracking-tight">
              <span className="text-[#FFB900]">Emp</span>HCM
            </span>
          </div>
          <button onClick={onClose} className="lg:hidden text-gray-400 hover:text-gray-600 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const hasChildren = !!item.children?.length;
            const isOpen = expanded[item.href] ?? false;
            const childActive = item.children?.some((c) => isActive(c.href)) ?? false;

            return (
              <div key={item.href}>
                {/* Parent item */}
                <div className="flex items-center">
                  <Link
                    href={item.href}
                    onClick={() => { if (!hasChildren) onClose(); }}
                    className={`
                      flex-1 flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all
                      ${(active && !childActive) || childActive
                        ? "bg-[#FFF8E1] text-[#FFB900] font-semibold"
                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900 font-medium"
                      }
                    `}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${(active && !childActive) || childActive ? "text-[#FFB900]" : "text-gray-400"}`} />
                    <span className="flex-1 truncate">{item.label}</span>
                  </Link>

                  {/* Expand/collapse arrow — only for items with children */}
                  {hasChildren && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(item.href)}
                      className={`p-2 rounded-lg transition-colors hover:bg-gray-100 ${childActive ? "text-[#FFB900]" : "text-gray-400"}`}
                    >
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                  )}
                </div>

                {/* Children — shown when expanded */}
                {hasChildren && isOpen && (
                  <div className="ml-4 mt-0.5 pl-3 border-l-2 border-gray-100 space-y-0.5">
                    {item.children!.map((child) => {
                      const ChildIcon = child.icon;
                      const childIsActive = isActive(child.href);
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={onClose}
                          className={`
                            flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all
                            ${childIsActive
                              ? "bg-[#FFF8E1] text-[#FFB900] font-semibold"
                              : "text-gray-500 hover:bg-gray-50 hover:text-gray-900 font-medium"
                            }
                          `}
                        >
                          <ChildIcon className={`w-3.5 h-3.5 shrink-0 ${childIsActive ? "text-[#FFB900]" : "text-gray-400"}`} />
                          <span className="truncate">{child.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-gray-100">
          <p className="text-[9px] text-gray-300 text-center truncate">
            {companyName} · Powered by EmpHCM
          </p>
        </div>
      </aside>
    </>
  );
}


