"use client";
import { useState, useTransition } from "react";
import { Plus, Trash2, Building2 } from "lucide-react";
import { createDepartmentAction, deleteDepartmentAction } from "@/app/actions/settings";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";

type Dept = { id: string; name: string; code: string; description: string; employees: number; positions: number };

export function DeptManager({ departments }: { departments: Dept[] }) {
  const [pending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", description: "" });
  const [error, setError] = useState("");

  const create = () => {
    if (!form.name || !form.code) { setError("Name and code required"); return; }
    startTransition(async () => {
      const res = await createDepartmentAction(form);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setForm({ name: "", code: "", description: "" });
      setShowForm(false);
      setError("");
    });
  };

  const remove = (id: string) => {
    if (!confirm("Delete this department? This cannot be undone if employees are assigned.")) return;
    setError("");
    startTransition(async () => {
      const res = await deleteDepartmentAction(id);
      if (!res.ok) setError(res.error);
    });
  };

  return (
    <div className="space-y-4">
      {error && !showForm && (
        <div className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-2">{error}</div>
      )}
      <div className="flex justify-end">
        <button onClick={() => setShowForm(v => !v)}
          className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700">
          <Plus className="w-4 h-4" /> Add Department
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {error && <div className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-2">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Name <span className="text-red-500">*</span></label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Engineering" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Code <span className="text-red-500">*</span></label>
              <input value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="e.g. ENG" maxLength={6} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
              <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Brief description" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={create} disabled={pending} className="flex-1 bg-blue-600 text-white rounded-xl py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60">
              {pending ? "Creating..." : "Create Department"}
            </button>
            <button onClick={() => setShowForm(false)} className="px-4 border border-slate-200 text-slate-600 rounded-xl text-sm hover:bg-slate-50">Cancel</button>
          </div>
        </div>
      )}

      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Department", "Code", "Employees", "Positions", "Actions"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {departments.map(d => (
              <tr key={d.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Building2 className="w-3.5 h-3.5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">{d.name}</p>
                      {d.description && <p className="text-xs text-slate-500">{d.description}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3"><span className="text-xs font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{d.code}</span></td>
                <td className="px-4 py-3 text-slate-700">{d.employees}</td>
                <td className="px-4 py-3 text-slate-700">{d.positions}</td>
                <td className="px-4 py-3">
                  {d.employees === 0 && (
                    <button onClick={() => remove(d.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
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
