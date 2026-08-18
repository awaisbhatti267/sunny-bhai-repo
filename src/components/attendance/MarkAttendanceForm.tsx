"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Clock } from "lucide-react";
import {
  markAttendanceAction,
  markAttendanceBulkAction,
} from "@/app/actions/attendance";
import { todayLocalKey } from "@/lib/dates";

type Employee = { id: string; firstName: string; lastName: string; empCode: string; department: { name: string } };

const STATUSES = [
  { v: "PRESENT", label: "Present", cls: "border-green-300 bg-green-50 text-green-700" },
  { v: "ABSENT", label: "Absent", cls: "border-red-300 bg-red-50 text-red-700" },
  { v: "LATE", label: "Late", cls: "border-yellow-300 bg-yellow-50 text-yellow-700" },
  { v: "HALF_DAY", label: "Half Day", cls: "border-orange-300 bg-orange-50 text-orange-700" },
  { v: "WORK_FROM_HOME", label: "WFH", cls: "border-blue-300 bg-blue-50 text-blue-700" },
  { v: "ON_LEAVE", label: "On Leave", cls: "border-purple-300 bg-purple-50 text-purple-700" },
];

export function MarkAttendanceForm({
  employees,
  myEmployeeId,
}: {
  employees: Employee[];
  myEmployeeId?: string;
}) {
  const router = useRouter();
  const today = todayLocalKey();
  const [form, setForm] = useState({
    employeeId: myEmployeeId || "",
    date: today,
    checkIn: "09:00",
    checkOut: "18:00",
    status: "PRESENT",
    notes: "",
  });
  const [bulkMode, setBulkMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submitSingle = async () => {
    if (!form.employeeId || form.employeeId === "ALL") {
      setError("Select an employee");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await markAttendanceAction({
        employeeId: form.employeeId,
        date: form.date,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        status: form.status,
        notes: form.notes,
      });
      if (!res.ok) throw new Error(res.error);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        router.refresh();
      }, 1500);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  const submitBulk = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await markAttendanceBulkAction({
        employeeIds: employees.map((e) => e.id),
        date: form.date,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        status: form.status,
        notes: form.notes,
      });
      if (!res.ok) throw new Error(res.error || "Bulk mark failed");
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        router.push("/dashboard/attendance");
      }, 1500);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  if (success)
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
        <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
        <h2 className="text-lg font-bold text-slate-800">Attendance Marked!</h2>
      </div>
    );

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-3">
        <button
          type="button"
          onClick={() => setBulkMode(false)}
          className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-colors ${
            !bulkMode
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Single Employee
        </button>
        <button
          type="button"
          onClick={() => setBulkMode(true)}
          className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-colors ${
            bulkMode
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Mark All ({employees.length} employees)
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {!bulkMode && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Employee <span className="text-red-500">*</span>
            </label>
            <select
              value={form.employeeId}
              onChange={(e) => set("employeeId", e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Select employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.firstName} {e.lastName} ({e.department.name})
                  {e.id === myEmployeeId ? " — You" : ""}
                </option>
              ))}
            </select>
            {myEmployeeId && (
              <button
                type="button"
                onClick={() => set("employeeId", myEmployeeId)}
                className="mt-2 text-xs text-blue-600 hover:underline"
              >
                Select myself
              </button>
            )}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Date
          </label>
          <input
            type="date"
            value={form.date}
            onChange={(e) => set("date", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Status
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {STATUSES.map((s) => (
              <button
                key={s.v}
                type="button"
                onClick={() => set("status", s.v)}
                className={`py-2 rounded-xl border-2 text-xs font-semibold transition-all ${
                  form.status === s.v
                    ? s.cls
                    : "border-slate-200 text-slate-500 hover:border-slate-300"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {(form.status === "PRESENT" ||
          form.status === "LATE" ||
          form.status === "WORK_FROM_HOME") && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                <Clock className="w-4 h-4 inline mr-1" />
                Check In
              </label>
              <input
                type="time"
                value={form.checkIn}
                onChange={(e) => set("checkIn", e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                <Clock className="w-4 h-4 inline mr-1" />
                Check Out
              </label>
              <input
                type="time"
                value={form.checkOut}
                onChange={(e) => set("checkOut", e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Notes (optional)
          </label>
          <input
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="e.g. Late due to traffic"
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          type="button"
          onClick={bulkMode ? submitBulk : submitSingle}
          disabled={loading}
          className="w-full bg-blue-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
        >
          {loading
            ? "Saving..."
            : bulkMode
              ? `Mark Attendance for All ${employees.length} Employees`
              : "Mark Attendance"}
        </button>
      </div>
    </div>
  );
}
