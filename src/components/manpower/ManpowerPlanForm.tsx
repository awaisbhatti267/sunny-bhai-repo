"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Pencil, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

type Dept = { id: string; name: string };
type Pos = { id: string; title: string; departmentId: string };
type Plan = {
  id: string;
  year: number;
  plannedHeadcount: number;
  notes: string | null;
  status: string;
  departmentId: string;
  positionId: string;
  department: { id: string; name: string };
  position: { id: string; title: string };
};

export function ManpowerPlanForm({
  departments,
  positions,
  plans,
}: {
  departments: Dept[];
  positions: Pos[];
  plans: Plan[];
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    departmentId: "",
    positionId: "",
    year: String(new Date().getFullYear()),
    plannedHeadcount: "1",
    notes: "",
    status: "DRAFT",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const filteredPositions = positions.filter(
    (p) => !form.departmentId || p.departmentId === form.departmentId
  );

  const reset = () => {
    setForm({
      departmentId: "",
      positionId: "",
      year: String(new Date().getFullYear()),
      plannedHeadcount: "1",
      notes: "",
      status: "DRAFT",
    });
    setEditingId(null);
    setShowForm(false);
    setError("");
  };

  const startEdit = (plan: Plan) => {
    setEditingId(plan.id);
    setForm({
      departmentId: plan.departmentId,
      positionId: plan.positionId,
      year: String(plan.year),
      plannedHeadcount: String(plan.plannedHeadcount),
      notes: plan.notes ?? "",
      status: plan.status,
    });
    setShowForm(true);
  };

  const save = async () => {
    if (!form.departmentId || !form.positionId || !form.year) {
      setError("Department, position and year required");
      return;
    }
    setLoading(true);
    setError("");
    const payload = {
      ...form,
      year: Number(form.year),
      plannedHeadcount: Number(form.plannedHeadcount),
    };
    const res = editingId
      ? await apiFetch(`/api/manpower/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        })
      : await apiFetch("/api/manpower", {
          method: "POST",
          body: JSON.stringify(payload),
        });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed");
      return;
    }
    reset();
    router.refresh();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this manpower plan?")) return;
    await apiFetch(`/api/manpower/${id}`, { method: "DELETE" });
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700">Headcount Plans</h2>
        <button
          onClick={() => {
            reset();
            setShowForm(true);
          }}
          className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> New Plan
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {error && (
            <div className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-2">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Department *
              </label>
              <select
                value={form.departmentId}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    departmentId: e.target.value,
                    positionId: "",
                  }))
                }
                disabled={!!editingId}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select…</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Position *
              </label>
              <select
                value={form.positionId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, positionId: e.target.value }))
                }
                disabled={!!editingId}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select…</option>
                {filteredPositions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Year *
              </label>
              <input
                type="number"
                value={form.year}
                onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Planned Headcount *
              </label>
              <input
                type="number"
                min="0"
                value={form.plannedHeadcount}
                onChange={(e) =>
                  setForm((f) => ({ ...f, plannedHeadcount: e.target.value }))
                }
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value }))
                }
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {["DRAFT", "APPROVED", "CLOSED"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Notes
              </label>
              <input
                value={form.notes}
                onChange={(e) =>
                  setForm((f) => ({ ...f, notes: e.target.value }))
                }
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={loading}
              className="flex-1 inline-flex items-center justify-center gap-1.5 bg-blue-600 text-white rounded-xl py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingId ? "Update Plan" : "Create Plan"}
            </button>
            <button
              onClick={reset}
              className="px-4 border border-slate-200 text-slate-600 rounded-xl text-sm hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Year", "Department", "Position", "Planned", "Status", "Actions"].map(
                (h) => (
                  <th
                    key={h}
                    className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide"
                  >
                    {h}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {plans.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">{p.year}</td>
                <td className="px-4 py-3 text-slate-600">{p.department.name}</td>
                <td className="px-4 py-3 text-slate-600">{p.position.title}</td>
                <td className="px-4 py-3 font-semibold text-blue-700">
                  {p.plannedHeadcount}
                </td>
                <td className="px-4 py-3">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                    {p.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <button
                      onClick={() => startEdit(p)}
                      className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => remove(p.id)}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {plans.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-slate-400 text-sm"
                >
                  No manpower plans yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
