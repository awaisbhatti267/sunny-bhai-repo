"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle } from "lucide-react";

export function TrainingCourseForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    title: "", description: "", trainer: "", category: "TECHNICAL",
    mode: "ONLINE", startDate: "", endDate: "", duration: "", maxParticipants: "", cost: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.startDate) { setError("Title and start date are required"); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/training", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setSuccess(true);
      setTimeout(() => router.push("/dashboard/training"), 1500);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Failed"); }
    finally { setLoading(false); }
  };

  if (success) return (
    <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
      <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
      <h2 className="text-lg font-bold text-slate-800">Training Course Created!</h2>
    </div>
  );

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Course Title <span className="text-red-500">*</span></label>
        <input value={form.title} onChange={e => set("title", e.target.value)} required placeholder="e.g. Leadership Development Program" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
        <textarea value={form.description} onChange={e => set("description", e.target.value)} rows={3} placeholder="Course objectives, topics covered..." className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Trainer / Instructor</label>
          <input value={form.trainer} onChange={e => set("trainer", e.target.value)} placeholder="Name or institution" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Category</label>
          <select value={form.category} onChange={e => set("category", e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            {["TECHNICAL", "SOFT_SKILLS", "COMPLIANCE", "LEADERSHIP", "SAFETY", "ONBOARDING", "GENERAL"].map(c => <option key={c} value={c}>{c.replace("_", " ")}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Mode</label>
          <select value={form.mode} onChange={e => set("mode", e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            {["ONLINE", "IN_PERSON", "HYBRID"].map(m => <option key={m} value={m}>{m.replace("_", " ")}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Duration (hours)</label>
          <input type="number" min="1" value={form.duration} onChange={e => set("duration", e.target.value)} placeholder="e.g. 8" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Start Date <span className="text-red-500">*</span></label>
          <input type="date" value={form.startDate} onChange={e => set("startDate", e.target.value)} required className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">End Date</label>
          <input type="date" value={form.endDate} onChange={e => set("endDate", e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Max Participants</label>
          <input type="number" min="1" value={form.maxParticipants} onChange={e => set("maxParticipants", e.target.value)} placeholder="e.g. 20" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Cost (PKR)</label>
          <input type="number" min="0" value={form.cost} onChange={e => set("cost", e.target.value)} placeholder="0 for free" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>
      <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60">
        {loading ? "Creating..." : "Create Training Course"}
      </button>
    </form>
  );
}
