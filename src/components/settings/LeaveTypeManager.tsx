"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Calendar } from "lucide-react";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";

type LT = { id: string; name: string; description: string; daysAllowed: number; isPaid: boolean; requests: number };

export function LeaveTypeManager({ leaveTypes }: { leaveTypes: LT[] }) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", daysAllowed: "15", isPaid: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const create = async () => {
    if (!form.name) { setError("Name required"); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/settings/leave-types", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, daysAllowed: Number(form.daysAllowed) }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      setForm({ name: "", description: "", daysAllowed: "15", isPaid: true });
      setShowForm(false); setError(""); router.refresh();
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Failed"); }
    finally { setLoading(false); }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this leave type?")) return;
    setError("");
    const res = await fetch(`/api/settings/leave-types/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to delete leave type");
      return;
    }
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setShowForm(v => !v)} className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700">
          <Plus className="w-4 h-4" /> Add Leave Type
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {error && <div className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-2">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Name *</label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Annual Leave" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Days Allowed</label>
              <input type="number" min="1" value={form.daysAllowed} onChange={e => setForm(f => ({ ...f, daysAllowed: e.target.value }))} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
              <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="col-span-2 flex items-center gap-2">
              <input type="checkbox" id="isPaid" checked={form.isPaid} onChange={e => setForm(f => ({ ...f, isPaid: e.target.checked }))} className="w-4 h-4 rounded accent-blue-600" />
              <label htmlFor="isPaid" className="text-sm text-slate-700 font-medium">Paid Leave</label>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={create} disabled={loading} className="flex-1 bg-blue-600 text-white rounded-xl py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60">
              {loading ? "Creating..." : "Create Leave Type"}
            </button>
            <button onClick={() => setShowForm(false)} className="px-4 border border-slate-200 text-slate-600 rounded-xl text-sm hover:bg-slate-50">Cancel</button>
          </div>
        </div>
      )}

      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Leave Type", "Days/Year", "Paid?", "Total Requests", "Actions"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {leaveTypes.map(lt => (
              <tr key={lt.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 bg-green-100 rounded-lg flex items-center justify-center">
                      <Calendar className="w-3.5 h-3.5 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">{lt.name}</p>
                      {lt.description && <p className="text-xs text-slate-500">{lt.description}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-700 font-medium">{lt.daysAllowed}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${lt.isPaid ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>
                    {lt.isPaid ? "Paid" : "Unpaid"}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-600">{lt.requests}</td>
                <td className="px-4 py-3">
                  {lt.requests === 0 && (
                    <button onClick={() => remove(lt.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ResponsiveTable>
    </div>
  );
}
