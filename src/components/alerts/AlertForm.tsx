"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Bell } from "lucide-react";

const ALERT_TYPES = [
  { v: "BIRTHDAY", label: "🎂 Birthday", desc: "Employee birthday reminder" },
  { v: "ANNIVERSARY", label: "🎉 Work Anniversary", desc: "Work anniversary celebration" },
  { v: "PROBATION_END", label: "📋 Probation End", desc: "Probation period ending" },
  { v: "CONTRACT_END", label: "📄 Contract End", desc: "Employment contract expiry" },
  { v: "LEAVE_BALANCE", label: "🏖️ Leave Balance", desc: "Low leave balance warning" },
  { v: "DOCUMENT_EXPIRY", label: "🪪 Document Expiry", desc: "Document expiration alert" },
  { v: "PERFORMANCE_DUE", label: "⭐ Review Due", desc: "Performance review reminder" },
  { v: "CUSTOM", label: "📢 Custom Alert", desc: "Custom notification" },
];

export function AlertForm() {
  const router = useRouter();
  const [form, setForm] = useState({ type: "", title: "", message: "", targetRole: "ALL", scheduledAt: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const selectType = (type: string, label: string) => {
    setForm(f => ({ ...f, type, title: f.title || label.split(" ").slice(1).join(" ") + " Alert" }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.type || !form.title || !form.message || !form.scheduledAt) { setError("All fields required"); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/alerts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setSuccess(true);
      setTimeout(() => router.push("/dashboard/alerts"), 1500);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Failed"); }
    finally { setLoading(false); }
  };

  if (success) return (
    <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
      <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
      <h2 className="text-lg font-bold text-slate-800">Alert Scheduled!</h2>
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}

      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <p className="text-sm font-semibold text-slate-700 mb-3">Alert Type</p>
        <div className="grid grid-cols-2 gap-2">
          {ALERT_TYPES.map(a => (
            <button key={a.v} type="button" onClick={() => selectType(a.v, a.label)}
              className={`p-3 rounded-xl border-2 text-left transition-all ${form.type === a.v ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:border-blue-300"}`}>
              <p className="text-sm font-semibold text-slate-800">{a.label}</p>
              <p className="text-xs text-slate-500">{a.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {form.type && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Alert Title</label>
            <input value={form.title} onChange={e => set("title", e.target.value)} required placeholder="e.g. Birthday Reminder" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Message</label>
            <textarea value={form.message} onChange={e => set("message", e.target.value)} rows={3} required placeholder="Notification message content..." className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Send To</label>
              <select value={form.targetRole} onChange={e => set("targetRole", e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                {[
                  ["ALL", "All Staff"],
                  ["SUPER_ADMIN", "Super Admin"],
                  ["HR_MANAGER", "HR Manager"],
                  ["DEPT_HEAD", "Dept. Head"],
                  ["FINANCE", "Finance"],
                  ["RECRUITER", "Recruiter"],
                  ["EMPLOYEE", "Employees"],
                ].map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Scheduled Date & Time</label>
              <input type="datetime-local" value={form.scheduledAt} onChange={e => set("scheduledAt", e.target.value)} required className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
        </div>
      )}

      <button type="submit" disabled={loading || !form.type}
        className="w-full bg-blue-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2">
        <Bell className="w-4 h-4" />
        {loading ? "Scheduling..." : "Schedule Alert"}
      </button>
    </form>
  );
}
