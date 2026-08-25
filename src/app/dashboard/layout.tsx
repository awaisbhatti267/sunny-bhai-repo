import { AppSessionProvider } from "@/components/providers/AppSessionProvider";
import { DashboardLayoutClient } from "@/components/layout/DashboardLayoutClient";

/** Sync layout — no DB/auth blocking. Shell stays mounted on sidebar navigation. */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppSessionProvider>
      <DashboardLayoutClient>{children}</DashboardLayoutClient>
    </AppSessionProvider>
  );
}
