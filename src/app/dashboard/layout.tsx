import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getCompanyForTenant, getTenant } from "@/lib/tenant";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // auth() is React.cache'd — getTenant() reuses the same session read
  const [session, tenant] = await Promise.all([auth(), getTenant()]);
  if (!session?.user?.id || !tenant) redirect("/login");

  const company = await getCompanyForTenant(tenant.companyId ?? null);

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <Sidebar
        companyName={company?.name ?? "WorkNest"}
        companyLogo={company?.logo ?? null}
        role={tenant.role}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar
          userName={session.user?.name ?? "User"}
          userRole={tenant.role}
          userAvatar={session.user?.avatar}
        />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
