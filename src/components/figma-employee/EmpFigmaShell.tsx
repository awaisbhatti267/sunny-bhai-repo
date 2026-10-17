"use client";

import type { ReactNode } from "react";
import { ShellNavProvider } from "@/components/layout/ShellNavContext";
import { EmpFigmaSidebar } from "./EmpFigmaSidebar";
import { EmpFigmaTopbar } from "./EmpFigmaTopbar";
import "./tokens.css";

type Props = {
  children: ReactNode;
  userName: string;
  userRole: string;
  userAvatar?: string | null;
  userId: string;
  companyLogo?: string | null;
  overlay?: ReactNode;
};

export function EmpFigmaShell({
  children,
  userName,
  userRole,
  userAvatar,
  userId,
  companyLogo,
  overlay,
}: Props) {
  return (
    <ShellNavProvider>
      <div className="emp-figma flex h-screen overflow-hidden print:h-auto print:overflow-visible">
        <EmpFigmaSidebar companyLogo={companyLogo} />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden print:h-auto print:overflow-visible">
          <EmpFigmaTopbar
            userName={userName}
            userRole={userRole}
            userAvatar={userAvatar}
            userId={userId}
          />
          <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 print:h-auto print:overflow-visible print:p-0">
            {children}
          </main>
        </div>
        {overlay}
      </div>
    </ShellNavProvider>
  );
}
