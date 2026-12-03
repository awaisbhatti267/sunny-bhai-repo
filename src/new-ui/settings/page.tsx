"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

type NotifPrefs = {
  emailEnabled: boolean;
  birthdayAlerts: boolean;
  workAnniversaries: boolean;
  leaveBalance: boolean;
  documentExpiry: boolean;
  payrollUpdates: boolean;
};

/* ─── Toggle switch ─── */
function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
        checked ? "bg-[#FFB900]" : "bg-gray-200"
      }`}
    >
      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
        checked ? "translate-x-6" : "translate-x-1"
      }`} />
    </button>
  );
}

export default function NewSettingsPage({
  userName,
  userAvatar,
  userPosition,
}: {
  userName: string;
  userAvatar?: string | null;
  userPosition?: string;
}) {
  const initials = userName.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  /* ── Password state ── */
  const [pw, setPw] = useState({ current: "", newPw: "", confirm: "" });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew]         = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwBusy, setPwBusy]   = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwOk, setPwOk]       = useState("");

  /* ── Notification prefs state ── */
  const [prefs, setPrefs] = useState<NotifPrefs>({
    emailEnabled:      true,
    birthdayAlerts:    false,
    workAnniversaries: true,
    leaveBalance:      true,
    documentExpiry:    false,
    payrollUpdates:    true,
  });
  const [prefsBusy, setPrefsBusy] = useState(false);

  /* Load notification prefs */
  useEffect(() => {
    fetch("/api/notifications/prefs")
      .then((r) => r.json())
      .then((d) => {
        if (d.prefs) {
          setPrefs({
            emailEnabled:      d.prefs.emailEnabled      ?? true,
            birthdayAlerts:    d.prefs.birthdayAlerts    ?? false,
            workAnniversaries: d.prefs.workAnniversaries ?? true,
            leaveBalance:      d.prefs.leaveBalance      ?? true,
            documentExpiry:    d.prefs.documentExpiry    ?? false,
            payrollUpdates:    d.prefs.payrollUpdates    ?? true,
          });
        }
      })
      .catch(() => {});
  }, []);

  /* Save a single pref toggle */
  async function savePref(key: keyof NotifPrefs, value: boolean) {
    const updated = { ...prefs, [key]: value };
    setPrefs(updated);
    setPrefsBusy(true);
    try {
      await fetch("/api/notifications/prefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
    } catch { /* ignore */ }
    finally { setPrefsBusy(false); }
  }

  /* Change password */
  async function handleChangePw(e: React.FormEvent) {
    e.preventDefault();
    setPwError(""); setPwOk("");
    if (pw.newPw !== pw.confirm) { setPwError("Passwords do not match"); return; }
    if (pw.newPw.length < 8)     { setPwError("Password must be at least 8 characters"); return; }
    setPwBusy(true);
    try {
      const res  = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: pw.current, newPassword: pw.newPw }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setPwOk("Password updated successfully!");
      setPw({ current: "", newPw: "", confirm: "" });
    } catch (e: unknown) {
      setPwError(e instanceof Error ? e.message : "Failed to update password");
    } finally {
      setPwBusy(false);
    }
  }

  const notifItems: { key: keyof NotifPrefs; label: string; desc: string }[] = [
    { key: "emailEnabled",      label: "Email notifications",  desc: "Master switch for email delivery" },
    { key: "birthdayAlerts",    label: "Birthday alerts",      desc: "Upcoming employee birthdays" },
    { key: "workAnniversaries", label: "Work anniversaries",   desc: "Employee joining anniversaries" },
    { key: "leaveBalance",      label: "Leave balance",        desc: "Low leave balance reminders" },
    { key: "documentExpiry",    label: "Document expiry",      desc: "Expiring employee documents" },
    { key: "payrollUpdates",    label: "Payroll",              desc: "Payroll processing and payment updates" },
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-5">

      {/* ── Header ── */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-400 mt-0.5">Your profile details and portal preferences.</p>
      </div>

      {/* ── Profile card + Change Password ── */}
      <div className="bg-white border border-gray-100 rounded-xl p-6 space-y-5">
        {/* User info */}
        <div className="flex items-center gap-4">
          {userAvatar ? (
            <img src={userAvatar} alt={userName} className="w-12 h-12 rounded-full object-cover shrink-0" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-[#FFB900] flex items-center justify-center text-white font-bold shrink-0">
              {initials}
            </div>
          )}
          <div>
            <p className="text-base font-semibold text-gray-900">{userName}</p>
            {userPosition && <p className="text-sm text-[#FFB900]">{userPosition}</p>}
          </div>
        </div>

        {/* Change password form */}
        <div>
          <h2 className="text-sm font-semibold text-gray-800 mb-3">Change Password</h2>

          {pwError && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm mb-3">{pwError}</div>}
          {pwOk    && <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm mb-3">{pwOk}</div>}

          <form onSubmit={handleChangePw} className="space-y-3">
            {/* Current password */}
            <div>
              <label className="block text-sm text-gray-600 mb-1">Current Password</label>
              <div className="relative">
                <input
                  type={showCurrent ? "text" : "password"}
                  value={pw.current}
                  onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] pr-10"
                />
                <button type="button" onClick={() => setShowCurrent((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* New password */}
            <div>
              <label className="block text-sm text-gray-600 mb-1">New Password</label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  value={pw.newPw}
                  onChange={(e) => setPw((p) => ({ ...p, newPw: e.target.value }))}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] pr-10"
                />
                <button type="button" onClick={() => setShowNew((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm password */}
            <div>
              <label className="block text-sm text-gray-600 mb-1">Confirm New Password</label>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  value={pw.confirm}
                  onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] pr-10"
                />
                <button type="button" onClick={() => setShowConfirm((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={pwBusy}
              className="bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-6 py-2.5 rounded-xl disabled:opacity-60 transition-colors"
            >
              {pwBusy ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>

      {/* ── Notifications ── */}
      <div className="bg-white border border-gray-100 rounded-xl p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Notifications</h2>
        <div className="space-y-4">
          {notifItems.map((item) => (
            <div key={item.key} className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-400">{item.label}</p>
                <p className="text-sm text-gray-800">{item.desc}</p>
              </div>
              <Toggle checked={prefs[item.key]} onChange={(v) => savePref(item.key, v)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
