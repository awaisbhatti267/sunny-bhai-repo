"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, type CSSProperties } from "react";
import { brandCssVars } from "@/lib/brand";
import { canAccessPath } from "@/lib/rbac";
import { DashboardShell } from "./DashboardShell";
import { SidebarClient } from "./SidebarClient";
import { SIDEBAR_NAV } from "./sidebar-nav";
import { Topbar } from "./Topbar";
import { PageContentSkeleton } from "@/components/shared/PageContentSkeleton";
import { PresenceKeepAlive } from "@/components/attendance/PresenceKeepAlive";

export function DashboardLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      const path =
        typeof window !== "undefined" ? window.location.pathname : "/dashboard";
      router.replace(`/login?callbackUrl=${encodeURIComponent(path)}`);
    }
  }, [status, router]);

  const role = session?.user?.role ?? "EMPLOYEE";

  const groups = useMemo(
    () =>
      SIDEBAR_NAV.map((group) => ({
        ...group,
        items: group.items.filter((item) => canAccessPath(role, item.href)),
      })).filter((group) => group.items.length > 0),
    [role]
  );

  const themeStyle = brandCssVars();

  if (status === "loading") {
    return (
      <div style={themeStyle as CSSProperties}>
        <DashboardShell
          sidebar={
            <div className="w-60 h-screen bg-slate-900 border-r border-white/5 animate-pulse" />
          }
          topbar={
            <div className="h-14 bg-white border-b border-slate-200 animate-pulse" />
          }
        >
          <PageContentSkeleton rows={8} showStats />
        </DashboardShell>
      </div>
    );
  }

  if (!session?.user?.id) return null;

  return (
    <div style={themeStyle as CSSProperties}>
      <DashboardShell
        sidebar={
          <SidebarClient
            groups={groups}
            companyName={session.user.companyName ?? "EmpHCM"}
            companyLogo={session.user.companyLogo ?? null}
            userId={session.user.id}
          />
        }
        topbar={
          <Topbar
            userName={session.user.name ?? "User"}
            userRole={role}
            userAvatar={session.user.avatar}
            userId={session.user.id}
          />
        }
      >
        <PresenceKeepAlive />
        {children}
      </DashboardShell>
    </div>
  );
}
