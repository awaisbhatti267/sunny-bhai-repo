"use client";

import { useState, type ReactNode } from "react";
import { Building2, Shield, UserRound, Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MyProfileDTO } from "@/lib/me-profile";
import { MyProfilePanel } from "./MyProfilePanel";
import type { ProfileChangeReqRow } from "./ProfileChangeRequestList";

type Tab = "profile" | "security" | "company";

export function SettingsTabs({
  profile,
  isHr,
  companyPanel,
  securityPanel,
  notificationsPanel,
  myProfileRequests = [],
  hasPendingProfileRequest = false,
}: {
  profile: MyProfileDTO;
  isHr: boolean;
  companyPanel: ReactNode;
  securityPanel: ReactNode;
  notificationsPanel: ReactNode;
  myProfileRequests?: ProfileChangeReqRow[];
  hasPendingProfileRequest?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("profile");

  const tabs: { id: Tab; label: string; icon: typeof UserRound; hrOnly?: boolean }[] =
    [
      { id: "profile", label: "My Profile", icon: UserRound },
      { id: "security", label: "Security", icon: Shield },
      { id: "company", label: "Company", icon: Building2, hrOnly: true },
    ];

  const visible = tabs.filter((t) => !t.hrOnly || isHr);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 w-fit">
        {visible.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors",
              tab === t.id
                ? "bg-white text-sky-800 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "profile" && (
        <MyProfilePanel
          profile={profile}
          myRequests={myProfileRequests}
          hasPendingRequest={hasPendingProfileRequest}
        />
      )}

      {tab === "security" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {securityPanel}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Bell className="w-5 h-5 text-orange-600" />
              <h2 className="font-semibold text-slate-800">
                Notification Preferences
              </h2>
            </div>
            {notificationsPanel}
          </div>
        </div>
      )}

      {tab === "company" && isHr && companyPanel}
    </div>
  );
}
