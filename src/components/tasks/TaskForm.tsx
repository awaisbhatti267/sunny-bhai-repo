"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle } from "lucide-react";

type Employee = {
  id: string;
  firstName: string;
  lastName: string;
  empCode: string;
  department: { name: string };
};

const CATEGORIES = ["GENERAL", "HR", "FINANCE", "IT", "OPERATIONS", "SALES", "LEGAL"];
const PRIORITIES = [
  { v: "LOW", label: "Low", cls: "border-green-300 bg-green-50 text-green-700" },
  { v: "MEDIUM", label: "Medium", cls: "border-yellow-300 bg-yellow-50 text-yellow-700" },
  { v: "HIGH", label: "High", cls: "border-orange-300 bg-orange-50 text-orange-700" },
  { v: "CRITICAL", label: "Critical", cls: "border-red-300 bg-red-50 text-red-700" },
];

export function TaskForm({
  employees,
  assignees,
  lockAssigneeToSelf = false,
  defaultAssigneeId,
  defaultAssignedById,
  lockAssignedByToSelf = false,
  teamAssignHint,
}: {
  /** Used for Assigned By (full company list for HR; self for employees/TL) */
  employees: Employee[];
  /** Used for Assign To — self-only / team / company */
  assignees?: Employee[];
  lockAssigneeToSelf?: boolean;
  defaultAssigneeId?: string;
  defaultAssignedById?: string;
  lockAssignedByToSelf?: boolean;
  teamAssignHint?: string;
}) {
  const router = useRouter();
  const assigneeOptions = assignees ?? employees;
  const [form, setForm] = useState({
    title: "",
    description: "",
    assigneeId: defaultAssigneeId ?? "",
    assignedById: defaultAssignedById ?? "",
    dueDate: "",
    priority: "MEDIUM",
    category: "GENERAL",
    tags: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    setForm((f) => ({
      ...f,
      ...(defaultAssigneeId ? { assigneeId: defaultAssigneeId } : {}),
      ...(defaultAssignedById ? { assignedById: defaultAssignedById } : {}),
    }));
  }, [defaultAssigneeId, defaultAssignedById]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const assigneeId =
      lockAssigneeToSelf && defaultAssigneeId
        ? defaultAssigneeId
        : form.assigneeId;
    const assignedById =
      lockAssignedByToSelf && defaultAssignedById
        ? defaultAssignedById
        : form.assignedById;
    if (!form.title || !assigneeId || !assignedById) {
      setError("Title, assignee, and assigner are required");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, assigneeId, assignedById }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setSuccess(true);
      setTimeout(() => router.push("/dashboard/tasks"), 1500);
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
        <h2 className="text-lg font-bold text-slate-800">Task Assigned!</h2>
        <p className="text-sm text-slate-500 mt-1">Redirecting to task board...</p>
      </div>
    );
  }

  const lockedAssignee = assigneeOptions.find(
    (e) => e.id === (defaultAssigneeId || form.assigneeId)
  );
  const lockedAssigner = employees.find(
    (e) => e.id === (defaultAssignedById || form.assignedById)
  );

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

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Task Title <span className="text-red-500">*</span>
        </label>
        <input
          value={form.title}
          onChange={(e) => set("title", e.target.value)}
          required
          placeholder="What needs to be done?"
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Description
        </label>
        <textarea
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          rows={3}
          placeholder="Detailed instructions, context, or acceptance criteria..."
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Assign To <span className="text-red-500">*</span>
          </label>
          {lockAssigneeToSelf ? (
            <div className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm bg-slate-50 text-slate-800">
              {lockedAssignee
                ? `${lockedAssignee.firstName} ${lockedAssignee.lastName} (${lockedAssignee.department.name})`
                : "You"}
              <input type="hidden" name="assigneeId" value={form.assigneeId} />
              <p className="text-[11px] text-slate-500 mt-1">
                You can only assign tasks to yourself
              </p>
            </div>
          ) : (
            <div>
              <select
                value={form.assigneeId}
                onChange={(e) => set("assigneeId", e.target.value)}
                required
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">Select employee</option>
                {assigneeOptions.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.firstName} {emp.lastName} ({emp.department.name})
                  </option>
                ))}
              </select>
              {teamAssignHint && (
                <p className="text-[11px] text-slate-500 mt-1">{teamAssignHint}</p>
              )}
            </div>
          )}
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Assigned By <span className="text-red-500">*</span>
          </label>
          {lockAssignedByToSelf ? (
            <div className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm bg-slate-50 text-slate-800">
              {lockedAssigner
                ? `${lockedAssigner.firstName} ${lockedAssigner.lastName} (${lockedAssigner.department.name})`
                : "You"}
              <input type="hidden" name="assignedById" value={form.assignedById} />
            </div>
          ) : (
            <select
              value={form.assignedById}
              onChange={(e) => set("assignedById", e.target.value)}
              required
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Select manager</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName} ({emp.department.name})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Due Date
          </label>
          <input
            type="date"
            value={form.dueDate}
            onChange={(e) => set("dueDate", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Category
          </label>
          <select
            value={form.category}
            onChange={(e) => set("category", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">
          Priority
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PRIORITIES.map((p) => (
            <button
              key={p.v}
              type="button"
              onClick={() => set("priority", p.v)}
              className={`py-2.5 rounded-xl border-2 text-sm font-semibold transition-all ${
                form.priority === p.v
                  ? p.cls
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
          Tags
        </label>
        <input
          value={form.tags}
          onChange={(e) => set("tags", e.target.value)}
          placeholder="e.g. urgent, review, Q4 (comma separated)"
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-blue-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
      >
        {loading ? "Assigning..." : "Assign Task"}
      </button>
    </form>
  );
}
