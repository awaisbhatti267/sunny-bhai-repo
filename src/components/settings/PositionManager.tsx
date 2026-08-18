"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Briefcase } from "lucide-react";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";

type Position = { id: string; title: string; code: string; level: string; departmentId: string; departmentName: string; employees: number; minSalary: number | null; maxSalary: number | null };
type Dept = { id: string; name: string };
const LEVELS = ["JUNIOR", "MID", "SENIOR", "LEAD", "MANAGER", "DIRECTOR", "C_LEVEL"];

export function PositionManager({ positions, departments }: { positions: Position[]; departments: Dept[] }) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", code: "", level: "MID", departmentId: "", minSalary: "", maxSalary: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const create = async () => {
    if (!form.title || !form.code || !form.departmentId) { setError("Title, code and department required"); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/settings/positions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, minSalary: form.minSalary ? Number(form.minSalary) : null, maxSalary: form.maxSalary ? Number(form.maxSalary) : null }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      setForm({ title: "", code: "", level: "MID", departmentId: "", minSalary: "", maxSalary: "" });
      setShowForm(false); setError(""); router.refresh();
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Failed"); }
    finally { setLoading(false); }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this position?")) return;
    setError("");
    const res = await fetch(`/api/settings/positions/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to delete position");
      return;
    }
    router.refresh();
  };

  const levelColors: Record<string, string> = {
    JUNIOR: "bg-slate-100 text-slate-600", MID: "bg-blue-100 text-blue-700",
    SENIOR: "bg-green-100 text-green-700", LEAD: "bg-cyan-100 text-cyan-700",
    MANAGER: "bg-purple-100 text-purple-700", DIRECTOR: "bg-orange-100 text-orange-700",
    C_LEVEL: "bg-red-100 text-red-700",
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setShowForm(v => !v)} className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700">
          <Plus className="w-4 h-4" /> Add Position
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {error && <div className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-2">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Title *</label>
              <input value={form.title} onChange={e => set("title", e.target.value)} placeholder="e.g. Software Engineer" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Code *</label>
              <input value={form.code} onChange={e => set("code", e.target.value.toUpperCase())} placeholder="e.g. SWE" maxLength={8} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Department *</label>
              <select value={form.departmentId} onChange={e => set("departmentId", e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Select department</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Level</label>
              <select value={form.level} onChange={e => set("level", e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                {LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Min Salary (PKR)</label>
              <input type="number" value={form.minSalary} onChange={e => set("minSalary", e.target.value)} placeholder="e.g. 50000" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Max Salary (PKR)</label>
              <input type="number" value={form.maxSalary} onChange={e => set("maxSalary", e.target.value)} placeholder="e.g. 100000" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={create} disabled={loading} className="flex-1 bg-blue-600 text-white rounded-xl py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60">
              {loading ? "Creating..." : "Create Position"}
            </button>
            <button onClick={() => setShowForm(false)} className="px-4 border border-slate-200 text-slate-600 rounded-xl text-sm hover:bg-slate-50">Cancel</button>
          </div>
        </div>
      )}

      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Position", "Department", "Level", "Employees", "Salary Range", "Actions"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {positions.map(p => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 bg-purple-100 rounded-lg flex items-center justify-center">
                      <Briefcase className="w-3.5 h-3.5 text-purple-600" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">{p.title}</p>
                      <p className="text-xs font-mono text-slate-400">{p.code}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">{p.departmentName}</td>
                <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${levelColors[p.level] ?? "bg-slate-100 text-slate-600"}`}>{p.level}</span></td>
                <td className="px-4 py-3 text-slate-700">{p.employees}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{p.minSalary && p.maxSalary ? `${p.minSalary.toLocaleString()} – ${p.maxSalary.toLocaleString()}` : "—"}</td>
                <td className="px-4 py-3">
                  {p.employees === 0 && (
                    <button onClick={() => remove(p.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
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
