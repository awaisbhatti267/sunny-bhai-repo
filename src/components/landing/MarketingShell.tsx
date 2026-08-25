import LandingNavbar from "@/components/landing/LandingNavbar";
import LandingFooter from "@/components/landing/LandingFooter";
import { auth } from "@/lib/auth";
import type { ReactNode } from "react";

export default async function MarketingShell({
  children,
  className = "bg-slate-50 min-h-screen",
}: {
  children: ReactNode;
  className?: string;
}) {
  const session = await auth();

  return (
    <div className={`${className} overflow-x-clip`}>
      <LandingNavbar session={session ?? null} />
      <div className="pt-24">{children}</div>
      <LandingFooter />
    </div>
  );
}
