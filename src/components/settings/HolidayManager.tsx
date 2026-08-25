"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, Calendar } from "lucide-react";
import { createHolidayAction, deleteHolidayAction } from "@/app/actions/holidays";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";

type Holiday = {
  id: string;
  name: string;
  date: string | Date;
  isRecurring: boolean;
};

export function HolidayManager({ holidays }: { holidays: Holiday[] }) {
  const [pending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", date: "", isRecurring: false });
  const [error, setError] = useState("");

  const create = () => {
    if (!form.name || !form.date) {
      setError("Name and date required");
      return;
    }
    setError("");
    startTransition(async () => {
      const res = await createHolidayAction(form);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setForm({ name: "", date: "", isRecurring: false });
      setShowForm(false);
    });
  };

  const remove = (id: string) => {
    if (!confirm("Delete this holiday?")) return;
    setError("");
    startTransition(async () => {
      const res = await deleteHolidayAction(id);
      if (!res.ok) setError(res.error);
    });
  };

  return (
    <div className="space-y-4">
      {error && !showForm && (
        <div className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-2">{error}</div>
      )}
      <div className="flex justify-end">
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-lg px-3 py-2 hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Add Holiday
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
                Name *
              </label>
              <input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Independence Day"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Date *
              </label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                id="isRecurring"
                checked={form.isRecurring}
                onChange={(e) =>
                  setForm((f) => ({ ...f, isRecurring: e.target.checked }))
                }
                className="w-4 h-4 rounded accent-blue-600"
              />
              <label htmlFor="isRecurring" className="text-sm text-slate-700 font-medium">
                Recurring yearly
              </label>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={create}
              disabled={pending}
              className="flex-1 bg-blue-600 text-white rounded-xl py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
            >
              {pending ? "Creating..." : "Create Holiday"}
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="px-4 border border-slate-200 text-slate-600 rounded-xl text-sm hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Holiday", "Date", "Recurring", "Actions"].map((h) => (
                <th
                  key={h}
                  className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {holidays.map((h) => (
              <tr key={h.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                    </div>
                    <p className="font-medium text-slate-800">{h.name}</p>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {new Date(h.date).toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      h.isRecurring
                        ? "bg-green-100 text-green-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {h.isRecurring ? "Yes" : "No"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => remove(h.id)}
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {holidays.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-slate-400 text-sm">
                  No holidays configured
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ResponsiveTable>
    </div>
  );
}
