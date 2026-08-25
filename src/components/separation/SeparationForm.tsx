"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, AlertTriangle } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

type Employee = { id: string; firstName: string; lastName: string; empCode: string; joiningDate: string | Date; basicSalary: number; department: { name: string }; position: { title: string } };

export function SeparationForm({ employees }: { employees: Employee[] }) {
  const router = useRouter();
  const [form, setForm] = useState({
    employeeId: "", separationType: "RESIGNATION",
    resignationDate: "", lastWorkingDate: "", noticePeriod: "30",
    exitInterviewDate: "", reason: "", settlementAmount: "",
  });
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const selectedEmp = employees.find(e => e.id === form.employeeId);

  useEffect(() => {
    if (!form.employeeId) return;
    let cancelled = false;
    setSuggesting(true);
    apiFetch<{ settlementAmount: number }>(
      "/api/separation/suggest",
      {
        method: "POST",
        body: JSON.stringify({
          employeeId: form.employeeId,
          noticePeriod: form.noticePeriod,
        }),
      }
    ).then((res) => {
      if (cancelled) return;
      setSuggesting(false);
      if (res.ok && res.data?.settlementAmount != null) {
        setForm((f) => ({
          ...f,
          settlementAmount: String(res.data!.settlementAmount),
        }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [form.employeeId, form.noticePeriod]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId || !form.lastWorkingDate) { setError("Employee and last working date are required"); return; }
    if (!confirmed) { setError("Please confirm the separation by checking the box below"); return; }
    setLoading(true); setError("");
    try {
      const res = await apiFetch("/api/separation", {
        method: "POST",
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(res.error ?? "Failed");
      setSuccess(true);
      setTimeout(() => router.push("/dashboard/separation"), 1500);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Failed"); }
    finally { setLoading(false); }
  };

  if (success) return (
    <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
      <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
      <h2 className="text-lg font-bold text-slate-800">Separation Initiated</h2>
      <p className="text-sm text-slate-500 mt-1">Employee status updated to Inactive</p>
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}

      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Employee <span className="text-red-500">*</span></label>
          <select value={form.employeeId} onChange={e => set("employeeId", e.target.value)} required className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            <option value="">Select employee</option>
            {employees.map(e => <option key={e.id} value={e.id}>{e.firstName} {e.lastName} — {e.position.title} ({e.department.name})</option>)}
          </select>
        </div>

        {selectedEmp && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm">
            <p className="font-semibold text-amber-800 mb-1">Employee Info</p>
            <div className="grid grid-cols-2 gap-1 text-amber-700">
              <span>Code: {selectedEmp.empCode}</span>
              <span>Dept: {selectedEmp.department.name}</span>
              <span>Joining: {new Date(selectedEmp.joiningDate).toLocaleDateString()}</span>
              <span>Salary: PKR {selectedEmp.basicSalary.toLocaleString()}</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Separation Type</label>
            <select value={form.separationType} onChange={e => set("separationType", e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              {["RESIGNATION", "TERMINATION", "RETIREMENT", "CONTRACT_END", "MUTUAL_SEPARATION", "DEATH"].map(t => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Notice Period (days)</label>
            <input type="number" min="0" value={form.noticePeriod} onChange={e => set("noticePeriod", e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          {form.separationType === "RESIGNATION" && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Resignation Date</label>
              <input type="date" value={form.resignationDate} onChange={e => set("resignationDate", e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Last Working Date <span className="text-red-500">*</span></label>
            <input type="date" value={form.lastWorkingDate} onChange={e => set("lastWorkingDate", e.target.value)} required className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Exit Interview Date</label>
            <input type="date" value={form.exitInterviewDate} onChange={e => set("exitInterviewDate", e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Final Settlement Amount (PKR)
              {suggesting && <span className="text-xs text-slate-400 font-normal ml-2">suggesting…</span>}
            </label>
            <input type="number" min="0" value={form.settlementAmount} onChange={e => set("settlementAmount", e.target.value)} placeholder="Auto-suggested when employee selected" className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Reason</label>
          <textarea value={form.reason} onChange={e => set("reason", e.target.value)} rows={3} placeholder="Reason for separation..." className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
        </div>
      </div>

      <div className="bg-red-50 border border-red-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-red-800">This action will mark the employee as Inactive</p>
            <p className="text-xs text-red-600 mt-0.5">The employee will no longer appear as active in the system. This cannot be undone without manual intervention.</p>
            <label className="flex items-center gap-2 mt-3 cursor-pointer">
              <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="w-4 h-4 rounded border-red-300" />
              <span className="text-sm text-red-700 font-medium">I confirm this separation is authorized</span>
            </label>
          </div>
        </div>
      </div>

      <button type="submit" disabled={loading || !confirmed} className="w-full bg-red-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-red-700 disabled:opacity-60">
        {loading ? "Processing..." : "Initiate Separation"}
      </button>
    </form>
  );
}
