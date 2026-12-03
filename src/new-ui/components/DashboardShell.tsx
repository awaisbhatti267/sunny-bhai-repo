"use client";

import { useState } from "react";
import { NewSidebar } from "./Sidebar";
import { NewTopbar } from "./Topbar";

interface DashboardShellProps {
  children: React.ReactNode;
  userName?: string;
  userRole?: string;
  userAvatar?: string | null;
  userId?: string;
  companyName?: string;
}

export function NewDashboardShell({
  children,
  userName = "User",
  userRole = "EMPLOYEE",
  userAvatar,
  userId,
  companyName,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <NewSidebar
        companyName={companyName}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <NewTopbar
          userName={userName}
          userRole={userRole}
          userAvatar={userAvatar}
          userId={userId}
          onMobileMenuToggle={() => setMobileOpen((v) => !v)}
        />

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}


