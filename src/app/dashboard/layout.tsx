import { AppSessionProvider } from "@/components/providers/AppSessionProvider";
import { DashboardLayoutClient } from "@/components/layout/DashboardLayoutClient";
import NewDashboardLayout from "@/new-ui/dashboard/layout";

/** Sync layout — no DB/auth blocking. Shell stays mounted on sidebar navigation. */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Old UI preserved below (DashboardLayoutClient)
  return <NewDashboardLayout>{children}</NewDashboardLayout>;
}
