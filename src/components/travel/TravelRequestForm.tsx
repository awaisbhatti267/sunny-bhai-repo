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

export function TravelRequestForm({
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
    destination: "",
    purpose: "",
    departureDate: "",
    returnDate: "",
    estimatedCost: "",
    transport: "FLIGHT",
    accommodation: "",
    notes: "",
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
    if (!employeeId || !form.destination || !form.departureDate) {
      setError("Employee, destination and departure date required");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const payload = {
        ...form,
        employeeId,
        estimatedCost:
          form.estimatedCost === "" ? null : Number(form.estimatedCost),
        accommodation: form.accommodation.trim() || null,
      };
      const res = await fetch("/api/travel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setSuccess(true);
      setTimeout(() => router.push("/dashboard/travel"), 1500);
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
        <h2 className="text-lg font-bold text-slate-800">
          Travel Request Submitted!
        </h2>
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
            Requesting travel for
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
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Destination <span className="text-red-500">*</span>
          </label>
          <input
            value={form.destination}
            onChange={(e) => set("destination", e.target.value)}
            required
            placeholder="e.g. Lahore, Dubai, London"
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Purpose of Travel
          </label>
          <input
            value={form.purpose}
            onChange={(e) => set("purpose", e.target.value)}
            placeholder="e.g. Client meeting, Conference, Training"
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Departure Date <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            value={form.departureDate}
            onChange={(e) => set("departureDate", e.target.value)}
            required
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Return Date
          </label>
          <input
            type="date"
            value={form.returnDate}
            onChange={(e) => set("returnDate", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Transport Mode
          </label>
          <select
            value={form.transport}
            onChange={(e) => set("transport", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            {["FLIGHT", "TRAIN", "BUS", "CAR", "OTHER"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Estimated Cost (PKR)
          </label>
          <input
            type="number"
            min="0"
            value={form.estimatedCost}
            onChange={(e) => set("estimatedCost", e.target.value)}
            placeholder="e.g. 50000"
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Accommodation
          </label>
          <input
            value={form.accommodation}
            onChange={(e) => set("accommodation", e.target.value)}
            placeholder="Hotel name or address"
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Additional Notes
        </label>
        <textarea
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={2}
          placeholder="Any other details..."
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="w-full bg-blue-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
      >
        {loading ? "Submitting..." : "Submit Travel Request"}
      </button>
    </form>
  );
}
