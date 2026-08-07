"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { leaveCreateSchema, zodErrorMessage } from "@/lib/validators";

type Employee = { id: string; firstName: string; lastName: string; empCode: string };
type LeaveType = { id: string; name: string; allowedDays: number; isPaid: boolean };
type Balance = { allowed: number; used: number; remaining: number; isPaid: boolean };

export function LeaveRequestForm({ employees, leaveTypes }: { employees: Employee[]; leaveTypes: LeaveType[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ employeeId: "", leaveTypeId: "", fromDate: "", toDate: "", reason: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [balance, setBalance] = useState<Balance | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const totalDays = form.fromDate && form.toDate
    ? Math.ceil((new Date(form.toDate).getTime() - new Date(form.fromDate).getTime()) / 86400000) + 1
    : 0;

  const selectedType = leaveTypes.find(lt => lt.id === form.leaveTypeId);

  useEffect(() => {
    if (!form.employeeId || !form.leaveTypeId) {
      setBalance(null);
      return;
    }
    let cancelled = false;
    setBalanceLoading(true);
    apiFetch<Balance & { success?: boolean }>(
      `/api/leave/balance?employeeId=${encodeURIComponent(form.employeeId)}&leaveTypeId=${encodeURIComponent(form.leaveTypeId)}`
    ).then((res) => {
      if (cancelled) return;
      setBalanceLoading(false);
      if (res.ok && res.data) {
        setBalance({
          allowed: res.data.allowed,
          used: res.data.used,
          remaining: res.data.remaining,
          isPaid: res.data.isPaid,
        });
      } else {
        setBalance(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [form.employeeId, form.leaveTypeId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = leaveCreateSchema.safeParse(form);
    if (!client.success) {
      setError(zodErrorMessage(client.error));
      return;
    }
    if (totalDays < 1) { setError("Invalid date range"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/leave", {
        method: "POST",
        body: JSON.stringify(client.data),
      });
      if (!res.ok) {
        const fieldMsg = res.fields ? Object.values(res.fields)[0] : null;
        throw new Error(fieldMsg || res.error || "Failed");
      }
      setSuccess(true);
      setTimeout(() => router.push("/dashboard/leave"), 1500);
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
        <h2 className="text-lg font-bold text-slate-800">Leave Request Submitted!</h2>
        <p className="text-sm text-slate-500 mt-1">Pending approval from HR Manager</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Employee <span className="text-red-500">*</span></label>
        <select value={form.employeeId} onChange={e => set("employeeId", e.target.value)} required
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
          <option value="">Select employee</option>
          {employees.map(emp => (
            <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName} ({emp.empCode})</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Leave Type <span className="text-red-500">*</span></label>
        <div className="grid grid-cols-3 gap-2">
          {leaveTypes.map(lt => (
            <button key={lt.id} type="button" onClick={() => set("leaveTypeId", lt.id)}
              className={`p-3 rounded-xl border text-left transition-all ${form.leaveTypeId === lt.id ? "border-blue-600 bg-blue-50" : "border-slate-200 hover:border-blue-300"}`}>
              <p className="text-sm font-semibold text-slate-800">{lt.name}</p>
              <p className="text-xs text-slate-500 mt-0.5">{lt.allowedDays} days · {lt.isPaid ? "Paid" : "Unpaid"}</p>
            </button>
          ))}
        </div>
        {form.employeeId && form.leaveTypeId && (
          <div className="mt-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-sm text-emerald-800">
            {balanceLoading ? (
              <span>Loading balance…</span>
            ) : balance ? (
              <span>
                Remaining <strong>{balance.remaining}</strong> / Allowed <strong>{balance.allowed}</strong> days
                {balance.used > 0 && (
                  <span className="text-emerald-600"> · {balance.used} used this year</span>
                )}
              </span>
            ) : (
              <span className="text-slate-500">Balance unavailable</span>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">From Date <span className="text-red-500">*</span></label>
          <input type="date" value={form.fromDate} onChange={e => set("fromDate", e.target.value)} required
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">To Date <span className="text-red-500">*</span></label>
          <input type="date" value={form.toDate} min={form.fromDate} onChange={e => set("toDate", e.target.value)} required
            className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>

      {totalDays > 0 && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
          <div className="text-center">
            <p className="text-2xl font-bold text-blue-700">{totalDays}</p>
            <p className="text-xs text-blue-600">Days</p>
          </div>
          {selectedType && (
            <div className="text-sm text-blue-700">
              <span className="font-medium">{selectedType.name}</span>
              <span className="text-blue-500"> · {selectedType.isPaid ? "Paid Leave" : "Unpaid Leave"}</span>
            </div>
          )}
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Reason <span className="text-red-500">*</span></label>
        <textarea value={form.reason} onChange={e => set("reason", e.target.value)} required rows={3}
          placeholder="Briefly describe the reason for leave..."
          className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
      </div>

      <button type="submit" disabled={loading}
        className="w-full bg-blue-600 text-white rounded-xl py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors">
        {loading ? "Submitting..." : "Submit Leave Request"}
      </button>
    </form>
  );
}
