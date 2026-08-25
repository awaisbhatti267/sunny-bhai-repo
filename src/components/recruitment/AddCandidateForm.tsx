"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Loader2, ChevronDown, ChevronUp } from "lucide-react";

export function AddCandidateForm({ jobPostingId }: { jobPostingId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ candidateName: "", candidateEmail: "", phone: "", coverLetter: "" });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.candidateName || !form.candidateEmail) return;
    setLoading(true); setMsg("");
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobPostingId, ...form }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setMsg("Candidate added!"); setForm({ candidateName: "", candidateEmail: "", phone: "", coverLetter: "" });
      setOpen(false); router.refresh();
    } catch (e: unknown) { setMsg(e instanceof Error ? e.message : "Failed"); }
    finally { setLoading(false); }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 transition-colors">
        <span className="flex items-center gap-2 font-semibold text-slate-800 text-sm">
          <UserPlus className="w-4 h-4 text-blue-600" /> Add Candidate Manually
        </span>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>
      {open && (
        <form onSubmit={submit} className="px-5 pb-5 border-t border-slate-100 pt-4 space-y-3">
          {msg && <p className={`text-xs font-medium ${msg.includes("added") ? "text-green-600" : "text-red-600"}`}>{msg}</p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">Full Name *</label>
              <input value={form.candidateName} onChange={e => setForm(f => ({ ...f, candidateName: e.target.value }))}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="John Smith" required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 block">Email *</label>
              <input type="email" value={form.candidateEmail} onChange={e => setForm(f => ({ ...f, candidateEmail: e.target.value }))}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="john@email.com" required />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1 block">Phone</label>
            <input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="+92 300 0000000" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 mb-1 block">Cover Letter / Notes</label>
            <textarea value={form.coverLetter} onChange={e => setForm(f => ({ ...f, coverLetter: e.target.value }))} rows={3}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              placeholder="Brief introduction or notes about this candidate…" />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={loading}
              className="flex items-center gap-1.5 text-sm bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />} Add Candidate
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
