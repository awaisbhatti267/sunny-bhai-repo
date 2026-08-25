"use client";

import type { ReactNode } from "react";
import { ShellNavProvider } from "./ShellNavContext";

export function DashboardShell({
  sidebar,
  topbar,
  children,
}: {
  sidebar: ReactNode;
  topbar: ReactNode;
  children: ReactNode;
}) {
  return (
    <ShellNavProvider>
      <div className="flex h-screen bg-slate-50 overflow-hidden print:h-auto print:overflow-visible">
        <div className="no-print print:hidden">{sidebar}</div>
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden print:overflow-visible print:h-auto">
          <div className="no-print print:hidden">{topbar}</div>
          <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-6 print:overflow-visible print:h-auto print:p-0 print:max-w-none">
            {children}
          </main>
        </div>
      </div>
    </ShellNavProvider>
  );
}
