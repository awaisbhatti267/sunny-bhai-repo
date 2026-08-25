"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle } from "lucide-react";

type Employee = { id: string; firstName: string; lastName: string; empCode: string; department: { name: string } };

export function PerformanceReviewForm({ employees }: { employees: Employee[] }) {
  const router = useRouter();
  const [form, setForm] = useState({
    employeeId: "", reviewerId: "", period: "", type: "ANNUAL",
    kpiScore: "", behaviorScore: "", strengths: "", improvements: "", goals: "",
    reviewDate: new Date().toISOString().split("T")[0],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId || !form.reviewerId || !form.period) { setError("Employee, reviewer and period are required"); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/performance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setSuccess(true);
      setTimeout(() => router.push("/dashboard/performance"), 1500);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Failed"); }
    finally { setLoading(false); }
  };

  if (success) return (
    <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
      <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
      <h2 className="text-lg font-bold text-slate-800">Review Created!</h2>
    </div>
  );

  const kpi = Number(form.kpiScore) || 0;
  const beh = Number(form.behaviorScore) || 0;
  const overall = kpi && beh ? ((kpi + beh) / 2).toFixed(1) : null;

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Employee <span className="text-red-500">*</span></label>
          <select value={form.employeeId} onChange={e => set("employeeId", e.target.value)} required className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            <option value="">Select employee</option>
            {employees.map(e => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.department.name})</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Reviewer <span className="text-red-500">*</span></label>
          <select value={form.reviewerId} onChange={e => set("reviewerId", e.target.value)} required className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            <option value="">Select reviewer</option>
            {employees.map(e => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Review Period <span className="text-red-500">*</span></label>
          <input value={form.period} onChange={e => set("period", e.target.value)} placeholder="e.g. Q1 2025, Jan–Jun 2025" required className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Review Type</label>
          <select value={form.type} onChange={e => set("type", e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            {["ANNUAL", "MID_YEAR", "QUARTERLY", "PROBATION", "SPECIAL"].map(t => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">KPI Score (1–5)</label>
          <input type="number" min="1" max="5" step="0.1" value={form.kpiScore} onChange={e => set("kpiScore", e.target.value)} placeholder="e.g. 4.2" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Behavior Score (1–5)</label>
          <input type="number" min="1" max="5" step="0.1" value={form.behaviorScore} onChange={e => set("behaviorScore", e.target.value)} placeholder="e.g. 3.8" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Review Date</label>
          <input type="date" value={form.reviewDate} onChange={e => set("reviewDate", e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        {overall && (
          <div className="flex items-center justify-center bg-blue-50 border border-blue-200 rounded-xl">
            <div className="text-center p-3">
              <p className="text-3xl font-bold text-blue-700">{overall}</p>
              <p className="text-xs text-blue-600">Overall Score</p>
            </div>
          </div>
        )}
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Strengths</label>
        <textarea value={form.strengths} onChange={e => set("strengths", e.target.value)} rows={2} placeholder="Key strengths observed..." className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Areas for Improvement</label>
        <textarea value={form.improvements} onChange={e => set("improvements", e.target.value)} rows={2} placeholder="Areas that need attention..." className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Goals for Next Period</label>
        <textarea value={form.goals} onChange={e => set("goals", e.target.value)} rows={2} placeholder="Goals and objectives to achieve..." className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
      </div>
      <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60">
        {loading ? "Saving Review..." : "Save Performance Review"}
      </button>
    </form>
  );
}
