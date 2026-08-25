"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Bell, CalendarDays } from "lucide-react";

const ALERT_TYPES = [
  {
    v: "EVENT",
    label: "Company Event",
    desc: "Seminar, meeting, floor gathering — invite all or one department",
  },
  { v: "CUSTOM", label: "Custom Notice", desc: "Any custom announcement" },
  { v: "BIRTHDAY", label: "Birthday", desc: "Employee birthday reminder" },
  {
    v: "ANNIVERSARY",
    label: "Work Anniversary",
    desc: "Work anniversary celebration",
  },
  {
    v: "PROBATION_END",
    label: "Probation End",
    desc: "Probation period ending",
  },
  {
    v: "CONTRACT_END",
    label: "Contract End",
    desc: "Employment contract expiry",
  },
  {
    v: "LEAVE_BALANCE",
    label: "Leave Balance",
    desc: "Low leave balance warning",
  },
  {
    v: "DOCUMENT_EXPIRY",
    label: "Document Expiry",
    desc: "Document expiration alert",
  },
  {
    v: "PERFORMANCE_DUE",
    label: "Review Due",
    desc: "Performance review reminder",
  },
];

type Dept = { id: string; name: string };

type AudienceMode = "ALL" | "DEPARTMENT" | "ROLE";

export function AlertForm({
  departments = [],
}: {
  departments?: Dept[];
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    type: "",
    title: "",
    message: "",
    targetRole: "ALL",
    targetDepartmentId: "",
    venue: "",
    scheduledAt: "",
  });
  const [audience, setAudience] = useState<AudienceMode>("ALL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const selectType = (type: string, label: string) => {
    setForm((f) => ({
      ...f,
      type,
      title:
        f.title ||
        (type === "EVENT" || type === "CUSTOM"
          ? label
          : `${label} Alert`),
      targetRole: type === "EVENT" || type === "CUSTOM" ? "ALL" : f.targetRole,
    }));
    if (type === "EVENT" || type === "CUSTOM") setAudience("ALL");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.type || !form.title || !form.message || !form.scheduledAt) {
      setError("All fields required");
      return;
    }
    if (audience === "DEPARTMENT" && !form.targetDepartmentId) {
      setError("Select a department for this event");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const targetRole =
        audience === "ALL"
          ? "ALL"
          : audience === "DEPARTMENT"
            ? "ALL"
            : form.targetRole;

      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: form.type,
          title: form.title,
          message: form.message,
          targetRole,
          targetDepartmentId:
            audience === "DEPARTMENT" ? form.targetDepartmentId : null,
          venue: form.venue.trim() || null,
          scheduledAt: form.scheduledAt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setSuccess(
        data.emailed
          ? "Event created and emailed to recipients!"
          : "Event / alert scheduled!"
      );
      setTimeout(() => router.push("/dashboard/alerts"), 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  if (success)
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
        <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
        <h2 className="text-lg font-bold text-slate-800">{success}</h2>
        <p className="text-sm text-slate-500 mt-1">
          It will appear under Dashboard → Upcoming Events for the selected audience.
        </p>
      </div>
    );

  const isEventLike = form.type === "EVENT" || form.type === "CUSTOM";

  return (
    <form onSubmit={submit} className="space-y-5">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <p className="text-sm font-semibold text-slate-700 mb-1">What are you creating?</p>
        <p className="text-xs text-slate-500 mb-3">
          Use <strong>Company Event</strong> for seminars, floor meetings, or department gatherings.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ALERT_TYPES.map((a) => (
            <button
              key={a.v}
              type="button"
              onClick={() => selectType(a.v, a.label)}
              className={`p-3 rounded-xl border-2 text-left transition-all ${
                form.type === a.v
                  ? "border-blue-500 bg-blue-50"
                  : a.v === "EVENT"
                    ? "border-sky-200 bg-sky-50/50 hover:border-blue-300"
                    : "border-slate-200 hover:border-blue-300"
              }`}
            >
              <p className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                {a.v === "EVENT" && <CalendarDays className="w-3.5 h-3.5 text-sky-600" />}
                {a.label}
              </p>
              <p className="text-xs text-slate-500">{a.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {form.type && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Title
            </label>
            <input
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              required
              placeholder={
                isEventLike
                  ? "e.g. All-hands seminar — Q3 roadmap"
                  : "e.g. Birthday Reminder"
              }
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Message / details
            </label>
            <textarea
              value={form.message}
              onChange={(e) => set("message", e.target.value)}
              rows={3}
              required
              placeholder={
                isEventLike
                  ? "All employees please join… / Finance dept meet on 2nd floor…"
                  : "Notification message content..."
              }
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {isEventLike && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Venue / floor (optional)
              </label>
              <input
                value={form.venue}
                onChange={(e) => set("venue", e.target.value)}
                placeholder="e.g. 2nd Floor · Seminar Hall · Main lobby"
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Who should see this?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
              {(
                [
                  ["ALL", "All employees"],
                  ["DEPARTMENT", "One department"],
                  ["ROLE", "By role"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setAudience(mode);
                    if (mode === "ALL") set("targetRole", "ALL");
                  }}
                  className={`rounded-xl border-2 px-3 py-2 text-xs font-semibold text-left ${
                    audience === mode
                      ? "border-blue-500 bg-blue-50 text-blue-800"
                      : "border-slate-200 text-slate-600 hover:border-blue-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {audience === "DEPARTMENT" && (
              <select
                value={form.targetDepartmentId}
                onChange={(e) => set("targetDepartmentId", e.target.value)}
                required
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">Select department…</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}

            {audience === "ROLE" && (
              <select
                value={form.targetRole}
                onChange={(e) => set("targetRole", e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {[
                  ["EMPLOYEE", "Employees"],
                  ["HR", "HR"],
                  ["HR_MANAGER", "HR Manager"],
                  ["DEPT_HEAD", "Dept. Head"],
                  ["FINANCE", "Finance"],
                  ["RECRUITER", "Recruiter"],
                  ["SUPER_ADMIN", "Super Admin"],
                ].map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Date & time
            </label>
            <input
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(e) => set("scheduledAt", e.target.value)}
              required
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !form.type}
        className="w-full bg-blue-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2"
      >
        <Bell className="w-4 h-4" />
        {loading
          ? "Saving…"
          : isEventLike
            ? "Create Event"
            : "Schedule Alert"}
      </button>
    </form>
  );
}
