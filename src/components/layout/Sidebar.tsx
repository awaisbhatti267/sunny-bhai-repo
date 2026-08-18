import { canAccessPath } from "@/lib/rbac";
import { SIDEBAR_NAV } from "./sidebar-nav";
import { SidebarClient } from "./SidebarClient";

type SidebarProps = {
  companyName?: string;
  companyLogo?: string | null;
  role?: string;
};

/**
 * Server wrapper: filters nav by role only.
 * Pending badges load client-side (see SidebarClient) so layout
 * does not block every navigation on remote DB counts.
 */
export async function Sidebar({
  companyName = "WorkNest",
  companyLogo = null,
  role = "EMPLOYEE",
}: SidebarProps) {
  const groups = SIDEBAR_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => canAccessPath(role, item.href)),
  })).filter((group) => group.items.length > 0);

  return (
    <SidebarClient
      groups={groups}
      companyName={companyName}
      companyLogo={companyLogo}
    />
  );
}
