"use client";

import { useState } from "react";
import { CalendarDays, MapPin, Users, X } from "lucide-react";
import { ModalShell } from "@/components/shared/ModalShell";

export type UpcomingEventItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  scheduledAt: string;
  targetRole: string;
  venue: string | null;
  departmentName: string | null;
};

const TYPE_EMOJI: Record<string, string> = {
  EVENT: "📅",
  CUSTOM: "📢",
  BIRTHDAY: "🎂",
  ANNIVERSARY: "🎉",
  PROBATION_END: "⏰",
  CONTRACT_END: "📋",
  LEAVE_BALANCE: "📅",
  DOCUMENT_EXPIRY: "🗂️",
  PERFORMANCE_DUE: "⭐",
};

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-PK", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function audienceLabel(e: UpcomingEventItem) {
  if (e.departmentName) return `${e.departmentName} department`;
  if (e.targetRole === "ALL") return "All employees";
  return e.targetRole.replace(/_/g, " ");
}

export function UpcomingEventsList({ events }: { events: UpcomingEventItem[] }) {
  const [active, setActive] = useState<UpcomingEventItem | null>(null);

  if (events.length === 0) {
    return (
      <div className="px-5 py-5 text-center">
        <p className="text-xs text-slate-400">No upcoming events</p>
      </div>
    );
  }

  return (
    <>
      <div className="divide-y divide-slate-100">
        {events.map((alert) => (
          <button
            key={alert.id}
            type="button"
            onClick={() => setActive(alert)}
            className="w-full px-5 py-3 text-left hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="text-base">
                {TYPE_EMOJI[alert.type] ?? "🔔"}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {alert.title}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {new Date(alert.scheduledAt).toLocaleDateString("en-PK", {
                    month: "short",
                    day: "numeric",
                  })}
                  {alert.venue ? ` · ${alert.venue}` : ""}
                  {alert.departmentName ? ` · ${alert.departmentName}` : ""}
                </p>
              </div>
              <span className="text-[10px] font-medium text-blue-600 shrink-0">
                Details
              </span>
            </div>
          </button>
        ))}
      </div>

      {active && (
        <ModalShell
          labelledBy="event-detail-title"
          onBackdropClick={() => setActive(null)}
          className="max-w-md"
        >
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-slate-50">
            <div className="flex items-start gap-3 min-w-0">
              <span className="text-2xl leading-none mt-0.5">
                {TYPE_EMOJI[active.type] ?? "🔔"}
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  {active.type.replace(/_/g, " ")}
                </p>
                <h2
                  id="event-detail-title"
                  className="text-base font-bold text-slate-900 leading-snug"
                >
                  {active.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActive(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/80"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-5 py-4 space-y-4">
            <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
              {active.message}
            </p>

            <div className="space-y-2 text-sm">
              <div className="flex items-start gap-2 text-slate-600">
                <CalendarDays className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
                <span>{formatWhen(active.scheduledAt)}</span>
              </div>
              {active.venue && (
                <div className="flex items-start gap-2 text-slate-600">
                  <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
                  <span>{active.venue}</span>
                </div>
              )}
              <div className="flex items-start gap-2 text-slate-600">
                <Users className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
                <span>{audienceLabel(active)}</span>
              </div>
            </div>
          </div>

          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
            <button
              type="button"
              onClick={() => setActive(null)}
              className="text-sm font-semibold px-4 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </ModalShell>
      )}
    </>
  );
}
