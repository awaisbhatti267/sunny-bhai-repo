"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { brandCssVars } from "@/lib/brand";
import { canAccessPath } from "@/lib/rbac";
import { DashboardShell } from "./DashboardShell";
import { SidebarClient } from "./SidebarClient";
import { SIDEBAR_NAV } from "./sidebar-nav";
import { Topbar } from "./Topbar";
import { PresenceKeepAlive } from "@/components/attendance/PresenceKeepAlive";
import { DashboardChatWidget } from "@/components/dashboard/DashboardChatWidget";
import { EmpFigmaShell } from "@/components/figma-employee/EmpFigmaShell";

const CHROME_KEY = "emphcm.dashboard-chrome.v1";
const EARNINGS_CACHE_KEY = "emphcm.live-earnings.v1";

type Chrome = {
  userId: string;
  name: string;
  role: string;
  avatar: string | null;
  companyName: string;
  companyLogo: string | null;
};

function readChrome(): Chrome | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CHROME_KEY);
    return raw ? (JSON.parse(raw) as Chrome) : null;
  } catch {
    return null;
  }
}

function writeChrome(chrome: Chrome) {
  try {
    sessionStorage.setItem(CHROME_KEY, JSON.stringify(chrome));
  } catch {
    /* ignore quota */
  }
}

function clearDashboardCaches() {
  try {
    sessionStorage.removeItem(CHROME_KEY);
    sessionStorage.removeItem(EARNINGS_CACHE_KEY);
  } catch {
    /* ignore */
  }
}

function SidebarPulse() {
  return (
    <aside
      className="no-print hidden h-screen w-60 border-r border-white/5 lg:block"
      style={{ backgroundColor: "var(--brand-secondary)" }}
      aria-hidden
    >
      <div className="flex items-center gap-3 border-b border-white/5 px-4 py-4">
        <div className="h-9 w-9 animate-pulse rounded-xl bg-white/10" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
          <div className="h-2 w-32 animate-pulse rounded bg-white/10" />
        </div>
      </div>
      <div className="space-y-2 px-4 py-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-9 animate-pulse rounded-xl bg-white/10"
            style={{ opacity: 1 - i * 0.08 }}
          />
        ))}
      </div>
    </aside>
  );
}

function TopbarPulse() {
  return (
    <div className="no-print flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4">
      <div className="h-8 w-8 animate-pulse rounded-xl bg-slate-100 lg:hidden" />
      <div className="h-8 max-w-md flex-1 animate-pulse rounded-lg bg-slate-100" />
      <div className="ml-auto h-8 w-8 animate-pulse rounded-full bg-slate-100" />
      <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-100" />
    </div>
  );
}

export function DashboardLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [cached, setCached] = useState<Chrome | null>(null);

  useEffect(() => {
    setCached(readChrome());
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      clearDashboardCaches();
      const path =
        typeof window !== "undefined" ? window.location.pathname : "/dashboard";
      router.replace(`/login?callbackUrl=${encodeURIComponent(path)}`);
    }
  }, [status, router]);

  useEffect(() => {
    if (!session?.user?.id) return;
    writeChrome({
      userId: session.user.id,
      name: session.user.name ?? "User",
      role: session.user.role ?? "EMPLOYEE",
      avatar: session.user.avatar ?? null,
      companyName: session.user.companyName ?? "EmpHCM",
      companyLogo: session.user.companyLogo ?? null,
    });
  }, [session]);

  const chrome: Chrome | null = session?.user?.id
    ? {
        userId: session.user.id,
        name: session.user.name ?? "User",
        role: session.user.role ?? "EMPLOYEE",
        avatar: session.user.avatar ?? null,
        companyName: session.user.companyName ?? "EmpHCM",
        companyLogo: session.user.companyLogo ?? null,
      }
    : cached;

  const role = chrome?.role ?? "EMPLOYEE";

  const groups = useMemo(
    () =>
      SIDEBAR_NAV.map((group) => ({
        ...group,
        items: group.items.filter((item) => canAccessPath(role, item.href)),
      })).filter((group) => group.items.length > 0),
    [role]
  );

  const themeStyle = brandCssVars();
  const useFigmaEmployee = role === "EMPLOYEE";

  if (status === "unauthenticated") return null;

  /* EMPLOYEE: Figma shell. Legacy SidebarClient/Topbar/DashboardShell files kept for HR/Admin. */
  if (useFigmaEmployee && chrome) {
    return (
      <div style={themeStyle as CSSProperties}>
        <EmpFigmaShell
          userName={chrome.name}
          userRole={role}
          userAvatar={chrome.avatar}
          userId={chrome.userId}
          companyLogo={chrome.companyLogo}
          overlay={
            <>
              {session?.user?.id ? <PresenceKeepAlive /> : null}
              <DashboardChatWidget role={role} />
            </>
          }
        >
          {children}
        </EmpFigmaShell>
      </div>
    );
  }

  return (
    <div style={themeStyle as CSSProperties}>
      <DashboardShell
        sidebar={
          chrome ? (
            <SidebarClient
              groups={groups}
              companyName={chrome.companyName}
              companyLogo={chrome.companyLogo}
              userId={chrome.userId}
            />
          ) : (
            <SidebarPulse />
          )
        }
        topbar={
          chrome ? (
            <Topbar
              userName={chrome.name}
              userRole={role}
              userAvatar={chrome.avatar}
              userId={chrome.userId}
            />
          ) : (
            <TopbarPulse />
          )
        }
      >
        {session?.user?.id ? <PresenceKeepAlive /> : null}
        {chrome ? <DashboardChatWidget role={role} /> : null}
        {children}
      </DashboardShell>
    </div>
  );
}
