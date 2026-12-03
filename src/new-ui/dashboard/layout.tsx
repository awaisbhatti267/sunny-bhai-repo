import { redirect } from "next/navigation";
import { getTenant, getCompanyForTenant } from "@/lib/tenant";
import { auth } from "@/lib/auth";
import { NewDashboardShell } from "@/new-ui/components/DashboardShell";

export default async function NewDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, tenant] = await Promise.all([auth(), getTenant()]);

  // For new-ui: if not logged in, show shell with guest defaults (no redirect)
  const userName = session?.user?.name ?? "Guest";
  const userRole = tenant?.role ?? "EMPLOYEE";
  const userAvatar = session?.user?.image ?? null;
  const userId = tenant?.userId;
  const companyId = tenant?.companyId ?? null;

  let companyName = "EmpHCM";
  if (companyId) {
    const company = await getCompanyForTenant(companyId);
    companyName = company?.name ?? "EmpHCM";
  }

  return (
    <NewDashboardShell
      userName={userName}
      userRole={userRole}
      userAvatar={userAvatar}
      userId={userId}
      companyName={companyName}
    >
      {children}
    </NewDashboardShell>
  );
}


