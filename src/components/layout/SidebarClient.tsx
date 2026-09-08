"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ComponentType } from "react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  Clock,
  Calendar,
  DollarSign,
  BarChart3,
  GraduationCap,
  Receipt,
  HelpCircle,
  Plane,
  UserMinus,
  FileText,
  Bell,
  TrendingUp,
  UserPlus,
  Settings,
  ChevronLeft,
  ChevronRight,
  Map,
  CheckSquare,
  MessagesSquare,
  Fingerprint,
  ClipboardList,
  Wallet,
  UserRound,
  FileStack,
  ShieldAlert,
  X,
  Search,
} from "lucide-react";
import type { SidebarIconKey, SidebarNavGroup } from "./sidebar-nav";
import { useShellNav } from "./ShellNavContext";
import { usePendingInbox } from "@/hooks/usePendingInbox";

const ICONS: Record<SidebarIconKey, ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  Clock,
  Calendar,
  DollarSign,
  BarChart3,
  GraduationCap,
  Receipt,
  HelpCircle,
  Plane,
  UserMinus,
  FileText,
  Bell,
  TrendingUp,
  UserPlus,
  Settings,
  Map,
  CheckSquare,
  MessagesSquare,
  Fingerprint,
  ClipboardList,
  Wallet,
  UserRound,
  FileStack,
  ShieldAlert,
};

type Props = {
  groups: SidebarNavGroup[];
  companyName: string;
  companyLogo?: string | null;
  userId?: string;
};

export function SidebarClient({
  groups,
  companyName,
  companyLogo = null,
  userId,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const { mobileOpen, closeMobile } = useShellNav();
  const { unseenByHref: badges, markHrefSeen } = usePendingInbox(
    userId || "default"
  );

  const initials = companyName
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <>
      <button
        type="button"
        className={cn(
          "lg:hidden fixed inset-0 z-40 bg-slate-900/50 transition-opacity",
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        aria-label="Close navigation overlay"
        aria-hidden={!mobileOpen}
        tabIndex={mobileOpen ? 0 : -1}
        onClick={closeMobile}
      />

      <aside
        id="app-sidebar"
        className={cn(
          "no-print flex flex-col border-r border-white/5 select-none",
          "fixed inset-y-0 left-0 z-50 w-60 max-w-[85vw] h-full",
          "transition-transform duration-300 ease-out",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          // Desktop: in-flow, sticky, collapsible width
          "lg:static lg:z-auto lg:translate-x-0 lg:h-screen lg:sticky lg:top-0 lg:max-w-none",
          collapsed ? "lg:w-16" : "lg:w-60"
        )}
        style={{ backgroundColor: "var(--brand-secondary)" }}
        aria-label="Main navigation"
      >
        <div
          className={cn(
            "flex items-center gap-3 border-b border-white/5 py-4",
            collapsed ? "lg:justify-center lg:px-3 px-4" : "px-4"
          )}
        >
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-lg shadow-blue-600/20 ring-1 ring-white/20">
            {companyLogo ? (
              <Image
                src={companyLogo}
                alt={companyName}
                width={36}
                height={36}
                className="h-full w-full bg-white object-contain p-0.5"
                unoptimized
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-[var(--brand-primary)] text-xs font-bold text-[var(--brand-on-primary)]">
                {initials}
              </span>
            )}
          </div>
          <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
            <p className="truncate text-sm font-bold leading-tight text-white">
              {companyName}
            </p>
            <p className="mt-0.5 text-[10px] font-medium leading-snug text-slate-400">
              <span className="block">Workforce and Project</span>
              <span className="block">Management</span>
            </p>
          </div>
          <button
            type="button"
            onClick={closeMobile}
            className="lg:hidden min-h-10 min-w-10 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4 scrollbar-thin">
          {groups.map((group) => (
            <div key={group.label}>
              <p
                className={cn(
                  "text-[10px] font-bold text-slate-600 uppercase tracking-wider px-2 mb-1",
                  collapsed && "lg:hidden"
                )}
              >
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = ICONS[item.icon];
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/dashboard" &&
                      pathname.startsWith(item.href));
                  const badge = badges[item.href] ?? 0;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={true}
                      onClick={() => {
                        markHrefSeen(item.href);
                        closeMobile();
                      }}
                      title={
                        collapsed
                          ? badge > 0
                            ? `${item.label} (${badge})`
                            : item.label
                          : undefined
                      }
                      className={cn(
                        "flex items-center gap-2.5 px-2.5 py-2.5 min-h-10 rounded-xl text-xs font-medium transition-all group relative",
                        isActive
                          ? "bg-[var(--brand-primary)] text-[var(--brand-on-primary)] shadow-md"
                          : "text-slate-400 hover:bg-white/5 hover:text-slate-100",
                        collapsed && "lg:justify-center lg:px-2"
                      )}
                    >
                      <span className="relative flex-shrink-0">
                        <Icon
                          className={cn(
                            "w-4 h-4",
                            isActive
                              ? "text-white"
                              : "text-slate-500 group-hover:text-slate-300"
                          )}
                        />
                        {collapsed && badge > 0 && (
                          <span className="absolute -top-1.5 -right-1.5 min-w-[0.9rem] h-[0.9rem] px-0.5 rounded-full bg-blue-500 text-white text-[8px] font-bold hidden lg:flex items-center justify-center">
                            {badge > 9 ? "9+" : badge}
                          </span>
                        )}
                      </span>
                      <span
                        className={cn(
                          "truncate flex-1",
                          collapsed && "lg:hidden"
                        )}
                      >
                        {item.label}
                      </span>
                      {badge > 0 && (
                        <span
                          className={cn(
                            "ml-auto min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center",
                            collapsed && "lg:hidden"
                          )}
                        >
                          {badge > 99 ? "99+" : badge}
                        </span>
                      )}
                      {isActive && badge === 0 && (
                        <div
                          className={cn(
                            "ml-auto w-1 h-4 bg-white/40 rounded-full",
                            collapsed && "lg:hidden"
                          )}
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3 top-16 border border-white/10 rounded-full w-6 h-6 hidden lg:flex items-center justify-center text-slate-500 hover:text-white hover:border-[var(--brand-primary)] transition-all z-10 shadow-md"
          style={{ backgroundColor: "var(--brand-secondary)" }}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="w-3 h-3" />
          ) : (
            <ChevronLeft className="w-3 h-3" />
          )}
        </button>

        <div
          className={cn(
            "px-4 py-3 border-t border-white/5",
            collapsed && "lg:hidden"
          )}
        >
          <p className="text-[10px] text-slate-600 text-center truncate">
            {companyName} · Powered by EmpHCM
          </p>
        </div>
      </aside>
    </>
  );
}
