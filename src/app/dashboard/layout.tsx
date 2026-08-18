import type { CSSProperties } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { brandCssVars } from "@/lib/brand";
import { getCachedCompanyBranding } from "@/lib/company-cache";
import { getTenant } from "@/lib/tenant";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, tenant] = await Promise.all([auth(), getTenant()]);
  if (!session?.user?.id || !tenant) redirect("/login");

  let companyName = session.user.companyName ?? null;
  let companyLogo = session.user.companyLogo ?? null;
  let primaryColor: string | undefined;
  let secondaryColor: string | undefined;

  if (tenant.companyId) {
    const cached = await getCachedCompanyBranding(tenant.companyId);
    companyName = companyName ?? cached?.name ?? null;
    companyLogo = companyLogo ?? cached?.logo ?? null;
    primaryColor = cached?.primaryColor;
    secondaryColor = cached?.secondaryColor;
  }

  const themeStyle = brandCssVars({ primaryColor, secondaryColor });

  return (
    <div style={themeStyle as CSSProperties}>
      <DashboardShell
        sidebar={
          <Sidebar
            companyName={companyName ?? "WorkNest"}
            companyLogo={companyLogo}
            role={tenant.role}
          />
        }
        topbar={
          <Topbar
            userName={session.user?.name ?? "User"}
            userRole={tenant.role}
            userAvatar={session.user?.avatar}
          />
        }
      >
        {children}
      </DashboardShell>
    </div>
  );
}
