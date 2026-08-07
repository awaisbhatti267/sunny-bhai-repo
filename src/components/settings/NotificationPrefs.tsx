"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

const STORAGE_KEY = "worknest-notification-prefs";

type Prefs = {
  emailEnabled: boolean;
  birthday: boolean;
  anniversary: boolean;
  leaveBalance: boolean;
  documentExpiry: boolean;
  payroll: boolean;
};

const defaults: Prefs = {
  emailEnabled: true,
  birthday: true,
  anniversary: true,
  leaveBalance: true,
  documentExpiry: true,
  payroll: true,
};

export function NotificationPrefs() {
  const [prefs, setPrefs] = useState<Prefs>(defaults);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setPrefs({ ...defaults, ...JSON.parse(raw) });
    } catch {
      /* ignore */
    }

    apiFetch<{ prefs: Prefs }>("/api/notifications/prefs").then((res) => {
      setLoading(false);
      if (res.ok && res.data?.prefs) {
        const next = { ...defaults, ...res.data.prefs };
        setPrefs(next);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      }
    });
  }, []);

  async function toggle(key: keyof Prefs) {
    const prev = prefs;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setError("");
    const res = await apiFetch("/api/notifications/prefs", {
      method: "PUT",
      body: JSON.stringify(next),
    });
    if (!res.ok) {
      setPrefs(prev);
      setError(res.error || "Failed to save");
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const items: { key: keyof Prefs; label: string; desc: string }[] = [
    { key: "emailEnabled", label: "Email notifications", desc: "Master switch for email delivery" },
    { key: "birthday", label: "Birthday alerts", desc: "Upcoming employee birthdays" },
    { key: "anniversary", label: "Work anniversaries", desc: "Employee joining anniversaries" },
    { key: "leaveBalance", label: "Leave balance", desc: "Low leave balance reminders" },
    { key: "documentExpiry", label: "Document expiry", desc: "Expiring employee documents" },
    { key: "payroll", label: "Payroll", desc: "Payroll processing and payment updates" },
  ];

  return (
    <div className="space-y-4">
      {loading && <p className="text-xs text-slate-400">Loading preferences…</p>}
      {saved && <p className="text-sm text-green-600">Preferences saved</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {items.map((item) => (
        <label key={item.key} className="flex items-center justify-between cursor-pointer">
          <div>
            <p className="text-sm font-medium text-slate-700">{item.label}</p>
            <p className="text-xs text-slate-500">{item.desc}</p>
          </div>
          <input
            type="checkbox"
            checked={prefs[item.key]}
            onChange={() => toggle(item.key)}
            className="w-4 h-4 rounded border-slate-300 text-blue-600"
          />
        </label>
      ))}
    </div>
  );
}
