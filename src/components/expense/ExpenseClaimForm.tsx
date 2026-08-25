"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Upload, FileText, X } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { expenseCreateSchema, zodErrorMessage } from "@/lib/schemas/client-forms";

type Employee = {
  id: string;
  firstName: string;
  lastName: string;
  empCode: string;
  department: { name: string };
};

const CATEGORIES = [
  "TRAVEL",
  "FOOD",
  "ACCOMMODATION",
  "MEDICAL",
  "COMMUNICATION",
  "OFFICE_SUPPLIES",
  "TRAINING",
  "OTHER",
];

export function ExpenseClaimForm({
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
    category: "TRAVEL",
    title: "",
    amount: "",
    currency: "PKR",
    expenseDate: new Date().toISOString().split("T")[0],
    description: "",
    receipt: "",
  });
  const [uploading, setUploading] = useState(false);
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

  const uploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("type", "document");
    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      set("receipt", data.url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = expenseCreateSchema.safeParse({
      ...form,
      employeeId: lockedEmployeeId || form.employeeId,
      amount: form.amount,
    });
    if (!client.success) {
      setError(zodErrorMessage(client.error));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/expense", {
        method: "POST",
        body: JSON.stringify(client.data),
      });
      if (!res.ok) {
        const fieldMsg = res.fields ? Object.values(res.fields)[0] : null;
        throw new Error(fieldMsg || res.error || "Failed");
      }
      setSuccess(true);
      setTimeout(() => router.push("/dashboard/expense"), 1500);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
        <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
        <h2 className="text-lg font-bold text-slate-800">Expense Submitted!</h2>
        <p className="text-slate-500 text-sm mt-1">
          Pending approval from HR / Finance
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
            Submitting claim for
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
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.firstName} {e.lastName} ({e.department.name})
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
                {c.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Expense Date
          </label>
          <input
            type="date"
            value={form.expenseDate}
            onChange={(e) => set("expenseDate", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Expense Title <span className="text-red-500">*</span>
          </label>
          <input
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            required
            placeholder="e.g. Flight to Karachi for client meeting"
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Amount <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            min="1"
            step="0.01"
            value={form.amount}
            onChange={(e) => set("amount", e.target.value)}
            required
            placeholder="e.g. 15000"
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Currency
          </label>
          <select
            value={form.currency}
            onChange={(e) => set("currency", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            {["PKR", "USD", "AED", "GBP", "EUR"].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Receipt
        </label>
        {form.receipt ? (
          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
            <FileText className="w-4 h-4 text-blue-600 flex-shrink-0" />
            <a
              href={form.receipt}
              target="_blank"
              rel="noreferrer"
              className="text-sm text-blue-600 hover:underline truncate flex-1"
            >
              Receipt uploaded
            </a>
            <button
              type="button"
              onClick={() => set("receipt", "")}
              className="p-1 hover:bg-slate-200 rounded-lg"
            >
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        ) : (
          <label className="flex items-center justify-center gap-2 border border-dashed border-slate-300 rounded-xl px-4 py-6 cursor-pointer hover:bg-slate-50 transition-colors">
            <Upload className="w-4 h-4 text-slate-500" />
            <span className="text-sm text-slate-600">
              {uploading ? "Uploading…" : "Upload receipt (JPG/PNG/PDF)"}
            </span>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              className="hidden"
              onChange={uploadReceipt}
              disabled={uploading}
            />
          </label>
        )}
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Description / Justification
        </label>
        <textarea
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          rows={3}
          placeholder="Provide context or justification for this expense..."
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>
      <button
        type="submit"
        disabled={loading || uploading}
        className="w-full bg-blue-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
      >
        {loading ? "Submitting..." : "Submit Expense Claim"}
      </button>
    </form>
  );
}
