"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle } from "lucide-react";

type Employee = {
  id: string;
  firstName: string;
  lastName: string;
  empCode: string;
};

const CATEGORIES = ["IT", "HR", "ADMIN", "FINANCE", "FACILITIES"];
const PRIORITIES = [
  {
    value: "LOW",
    label: "Low",
    cls: "bg-green-50 border-green-200 text-green-700",
  },
  {
    value: "MEDIUM",
    label: "Medium",
    cls: "bg-yellow-50 border-yellow-200 text-yellow-700",
  },
  {
    value: "HIGH",
    label: "High",
    cls: "bg-orange-50 border-orange-200 text-orange-700",
  },
  {
    value: "CRITICAL",
    label: "Critical",
    cls: "bg-red-50 border-red-200 text-red-700",
  },
];

export function TicketForm({
  employees,
  lockedEmployeeId,
  hideEmployeeSelect = false,
}: {
  employees: Employee[];
  lockedEmployeeId?: string;
  hideEmployeeSelect?: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    employeeId: lockedEmployeeId ?? "",
    category: "",
    title: "",
    description: "",
    priority: "MEDIUM",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (lockedEmployeeId) {
      setForm((f) => ({ ...f, employeeId: lockedEmployeeId }));
    }
  }, [lockedEmployeeId]);

  const lockedEmp = employees.find(
    (e) => e.id === (lockedEmployeeId || form.employeeId)
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const employeeId = lockedEmployeeId || form.employeeId;
    if (!employeeId || !form.category || !form.title || !form.description) {
      setError("All fields required");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, employeeId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setSuccess(true);
      setTimeout(() => router.push("/dashboard/helpdesk"), 1500);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle className="w-9 h-9 text-green-600" />
        </div>
        <h2 className="text-lg font-bold text-slate-800">Ticket Submitted!</h2>
        <p className="text-sm text-slate-500 mt-1">
          Your ticket has been raised and will be resolved soon.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
    >
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {hideEmployeeSelect ? (
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-xs font-medium text-slate-500 mb-0.5">
            Raising ticket as
          </p>
          <p className="text-sm font-semibold text-slate-800">
            {lockedEmp
              ? `${lockedEmp.firstName} ${lockedEmp.lastName} (${lockedEmp.empCode})`
              : "You"}
          </p>
          <input type="hidden" name="employeeId" value={form.employeeId} />
        </div>
      ) : (
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Employee <span className="text-red-500">*</span>
          </label>
          <select
            value={form.employeeId}
            onChange={(e) => set("employeeId", e.target.value)}
            required
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">Select employee</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.firstName} {emp.lastName} ({emp.empCode})
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Category <span className="text-red-500">*</span>
        </label>
        <div className="flex gap-2 flex-wrap">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => set("category", cat)}
              className={`px-4 py-2 rounded-xl border text-sm font-medium transition-all ${
                form.category === cat
                  ? "bg-blue-600 border-blue-600 text-white"
                  : "border-slate-200 text-slate-600 hover:border-blue-300"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Priority
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PRIORITIES.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => set("priority", p.value)}
              className={`py-2 rounded-xl border text-sm font-semibold transition-all ${
                form.priority === p.value
                  ? p.cls + " border-current"
                  : "border-slate-200 text-slate-500 hover:border-slate-300"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Subject <span className="text-red-500">*</span>
        </label>
        <input
          value={form.title}
          onChange={(e) => set("title", e.target.value)}
          required
          placeholder="Brief description of the issue"
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Description <span className="text-red-500">*</span>
        </label>
        <textarea
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          required
          rows={4}
          placeholder="Provide detailed information about the issue..."
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-blue-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
      >
        {loading ? "Submitting..." : "Submit Ticket"}
      </button>
    </form>
  );
}
