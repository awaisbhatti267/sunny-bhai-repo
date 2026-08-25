"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { leaveCreateSchema, zodErrorMessage } from "@/lib/schemas/client-forms";

type Employee = { id: string; firstName: string; lastName: string; empCode: string };
type LeaveType = { id: string; name: string; allowedDays: number; isPaid: boolean };
type Balance = {
  allowed: number;
  used: number;
  usedApproved: number;
  usedPending: number;
  remaining: number;
  usedThisMonth: number;
  isPaid: boolean;
  year?: number;
  month?: number;
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const LONG_LEAVE_DAYS = 15;

function pickDefaultLeaveTypeId(types: LeaveType[]): string {
  if (types.length === 0) return "";
  const byName = (re: RegExp) => types.find((t) => re.test(t.name));
  return (
    byName(/casual/i)?.id ||
    byName(/annual|vacation|privilege/i)?.id ||
    byName(/sick/i)?.id ||
    types.find((t) => t.isPaid)?.id ||
    types[0].id
  );
}

function isLongLeaveType(name: string, allowedDays: number): boolean {
  if (allowedDays >= 30) return true;
  return /matern|patern|unpaid|sabbatical|long/i.test(name);
}

export function LeaveRequestForm({
  employees,
  leaveTypes,
  lockedEmployeeId,
  hideEmployeeSelect = false,
}: {
  employees: Employee[];
  leaveTypes: LeaveType[];
  lockedEmployeeId?: string;
  hideEmployeeSelect?: boolean;
}) {
  const router = useRouter();
  const defaultLeaveTypeId = useMemo(
    () => pickDefaultLeaveTypeId(leaveTypes),
    [leaveTypes]
  );
  const [form, setForm] = useState({
    employeeId: lockedEmployeeId ?? "",
    leaveTypeId: defaultLeaveTypeId,
    fromDate: "",
    toDate: "",
    reason: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [balances, setBalances] = useState<Record<string, Balance>>({});
  const [balanceLoading, setBalanceLoading] = useState(false);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    setForm((f) => ({
      ...f,
      employeeId: lockedEmployeeId || f.employeeId,
      leaveTypeId: f.leaveTypeId || defaultLeaveTypeId,
    }));
  }, [lockedEmployeeId, defaultLeaveTypeId]);

  const lockedEmp = employees.find(
    (e) => e.id === (lockedEmployeeId || form.employeeId)
  );

  const totalDays =
    form.fromDate && form.toDate
      ? Math.ceil(
          (new Date(form.toDate).getTime() - new Date(form.fromDate).getTime()) /
            86400000
        ) + 1
      : 0;

  const selectedType = leaveTypes.find((lt) => lt.id === form.leaveTypeId);
  const selectedBalance = form.leaveTypeId
    ? balances[form.leaveTypeId]
    : null;
  const isLongRequest = totalDays >= LONG_LEAVE_DAYS;

  const loadBalances = useCallback(async (employeeId: string) => {
    if (!employeeId || leaveTypes.length === 0) {
      setBalances({});
      return;
    }
    setBalanceLoading(true);
    const entries = await Promise.all(
      leaveTypes.map(async (lt) => {
        const res = await apiFetch<Balance & { success?: boolean }>(
          `/api/leave/balance?employeeId=${encodeURIComponent(employeeId)}&leaveTypeId=${encodeURIComponent(lt.id)}`
        );
        if (res.ok && res.data) {
          return [
            lt.id,
            {
              allowed: res.data.allowed,
              used: res.data.used,
              usedApproved: res.data.usedApproved ?? res.data.used,
              usedPending: res.data.usedPending ?? 0,
              remaining: res.data.remaining,
              usedThisMonth: res.data.usedThisMonth ?? 0,
              isPaid: res.data.isPaid,
              year: res.data.year,
              month: res.data.month,
            } satisfies Balance,
          ] as const;
        }
        return null;
      })
    );
    const map: Record<string, Balance> = {};
    for (const e of entries) {
      if (e) map[e[0]] = e[1];
    }
    setBalances(map);
    setBalanceLoading(false);
  }, [leaveTypes]);

  useEffect(() => {
    const empId = lockedEmployeeId || form.employeeId;
    if (!empId) {
      setBalances({});
      return;
    }
    void loadBalances(empId);
  }, [lockedEmployeeId, form.employeeId, loadBalances]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      employeeId: lockedEmployeeId || form.employeeId,
      leaveTypeId: form.leaveTypeId || defaultLeaveTypeId,
    };
    if (!payload.leaveTypeId) {
      setError("No leave types are configured. Contact HR.");
      return;
    }
    if (!payload.employeeId) {
      setError("Employee is required");
      return;
    }
    const client = leaveCreateSchema.safeParse(payload);
    if (!client.success) {
      setError(zodErrorMessage(client.error));
      return;
    }
    if (totalDays < 1) {
      setError("Select from and to dates for your leave");
      return;
    }
    const bal = balances[payload.leaveTypeId];
    if (bal && bal.isPaid && totalDays > bal.remaining) {
      setError(
        `You only have ${bal.remaining} day(s) remaining for ${selectedType?.name ?? "this leave type"} (pending requests already reserved)`
      );
      return;
    }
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
      // Refresh balances so remaining drops immediately (pending reserved)
      await loadBalances(payload.employeeId);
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
      <div className="rounded-2xl border border-sky-100/80 bg-gradient-to-b from-white to-sky-50/40 p-16 text-center shadow-[0_8px_24px_-12px_rgba(14,165,233,0.25),0_1px_0_rgba(255,255,255,0.8)_inset]">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 shadow-sm">
          <CheckCircle className="h-9 w-9 text-green-600" />
        </div>
        <h2 className="text-lg font-bold text-slate-800">Leave Request Submitted!</h2>
        <p className="mt-1 text-sm text-slate-500">
          Balance updated (days reserved while pending HR approval)
        </p>
      </div>
    );
  }

  const monthLabel =
    selectedBalance?.month != null
      ? MONTHS[selectedBalance.month - 1]
      : MONTHS[new Date().getMonth()];

  const card =
    "rounded-2xl border border-sky-100/70 bg-gradient-to-b from-white to-sky-50/30 shadow-[0_6px_18px_-10px_rgba(14,165,233,0.28),0_1px_0_rgba(255,255,255,0.95)_inset]";
  const field =
    "w-full rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-sky-400/50";

  return (
    <form onSubmit={submit} className={`${card} space-y-5 p-5 sm:p-6`}>
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {hideEmployeeSelect ? (
        <div className="rounded-xl border border-sky-100 bg-gradient-to-b from-sky-50/80 to-white px-4 py-3 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_2px_6px_-2px_rgba(14,165,233,0.12)]">
          <p className="mb-0.5 text-xs font-medium text-slate-500">
            Requesting leave for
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
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Employee <span className="text-red-500">*</span>
          </label>
          <select
            value={form.employeeId}
            onChange={(e) => set("employeeId", e.target.value)}
            required
            className={field}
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            From Date <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            value={form.fromDate}
            onChange={(e) => set("fromDate", e.target.value)}
            required
            className={field}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            To Date <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            value={form.toDate}
            min={form.fromDate}
            onChange={(e) => set("toDate", e.target.value)}
            required
            className={field}
          />
        </div>
      </div>

      {totalDays > 0 && (
        <div
          className={`flex items-center gap-3 rounded-xl border px-4 py-3 shadow-[0_2px_8px_-4px_rgba(14,165,233,0.2),inset_0_1px_0_rgba(255,255,255,0.85)] ${
            isLongRequest
              ? "border-amber-200 bg-gradient-to-b from-amber-50 to-white"
              : "border-sky-100 bg-gradient-to-b from-sky-50 to-white"
          }`}
        >
          <div className="min-w-[56px] text-center">
            <p
              className={`text-2xl font-bold ${
                isLongRequest ? "text-amber-800" : "text-sky-700"
              }`}
            >
              {totalDays}
            </p>
            <p
              className={`text-xs ${
                isLongRequest ? "text-amber-700" : "text-sky-600"
              }`}
            >
              {totalDays === 1 ? "Day" : "Days"} requested
            </p>
          </div>
          <div
            className={`text-sm ${
              isLongRequest ? "text-amber-900" : "text-sky-800"
            }`}
          >
            <p className="font-medium">
              {selectedType?.name ?? "Leave"} ·{" "}
              {selectedType?.isPaid ? "Paid" : "Unpaid"}
              {isLongRequest ? " · Long leave" : ""}
            </p>
            <p
              className={`mt-0.5 text-xs ${
                isLongRequest ? "text-amber-700" : "text-sky-600/90"
              }`}
            >
              {isLongRequest
                ? "1–3 month style request — days come from this type’s year pool (e.g. Maternity / Unpaid)."
                : "Days come from these dates. Balance updates when you submit (pending reserves days)."}
            </p>
          </div>
        </div>
      )}

      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">
          Leave Type <span className="text-red-500">*</span>
        </label>
        <p className="mb-2 text-xs text-slate-500">
          Year allowance (not per month). Remaining drops after each request —
          including while pending. Casual/Annual selected by default.
        </p>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {leaveTypes.map((lt) => {
            const bal = balances[lt.id];
            const selected = form.leaveTypeId === lt.id;
            const longType = isLongLeaveType(lt.name, lt.allowedDays);
            return (
              <button
                key={lt.id}
                type="button"
                onClick={() => {
                  set("leaveTypeId", lt.id);
                  setError("");
                }}
                className={`rounded-xl border p-3.5 text-left transition-all ${
                  selected
                    ? longType
                      ? "border-amber-400 bg-gradient-to-b from-amber-50 to-white shadow-[0_6px_14px_-8px_rgba(217,119,6,0.45),inset_0_1px_0_rgba(255,255,255,0.9)] ring-2 ring-amber-200/80"
                      : "border-sky-400 bg-gradient-to-b from-sky-50 to-white shadow-[0_6px_14px_-8px_rgba(14,165,233,0.4),inset_0_1px_0_rgba(255,255,255,0.9)] ring-2 ring-sky-200/80"
                    : longType
                      ? "border-amber-200/80 bg-gradient-to-b from-amber-50/60 to-white shadow-[0_3px_10px_-6px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] hover:border-amber-300"
                      : "border-sky-100 bg-gradient-to-b from-white to-sky-50/40 shadow-[0_3px_10px_-6px_rgba(14,165,233,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-sky-300"
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <p className="text-sm font-semibold text-slate-800">{lt.name}</p>
                  {longType && (
                    <span className="shrink-0 rounded bg-amber-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-900">
                      Long
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {lt.allowedDays}/year · {lt.isPaid ? "Paid" : "Unpaid"}
                </p>
                {balanceLoading && !bal ? (
                  <p className="mt-1 text-[11px] text-slate-400">Loading…</p>
                ) : bal ? (
                  <div className="mt-1.5 space-y-0.5">
                    <p
                      className={`text-[11px] font-semibold ${
                        bal.remaining <= 0
                          ? "text-red-600"
                          : longType
                            ? "text-amber-800"
                            : "text-emerald-700"
                      }`}
                    >
                      {bal.remaining} left / {bal.allowed} year
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {MONTHS[(bal.month ?? new Date().getMonth() + 1) - 1]}:{" "}
                      {bal.usedThisMonth} used
                      {bal.usedPending > 0
                        ? ` · ${bal.usedPending} pending`
                        : ""}
                    </p>
                  </div>
                ) : null}
                {selected && (
                  <p
                    className={`mt-1 text-[11px] font-medium ${
                      longType ? "text-amber-700" : "text-sky-600"
                    }`}
                  >
                    Selected
                  </p>
                )}
              </button>
            );
          })}
        </div>
        {form.employeeId && form.leaveTypeId && selectedBalance && (
          <div
            className={`mt-3 rounded-xl border px-4 py-2.5 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] ${
              isLongLeaveType(
                selectedType?.name ?? "",
                selectedType?.allowedDays ?? 0
              )
                ? "border-amber-200 bg-gradient-to-b from-amber-50 to-white text-amber-900"
                : "border-emerald-200 bg-gradient-to-b from-emerald-50 to-white text-emerald-800"
            }`}
          >
            <strong>{selectedBalance.remaining}</strong> days left this year
            {" · "}
            {monthLabel} used <strong>{selectedBalance.usedThisMonth}</strong>
            {selectedBalance.usedPending > 0 && (
              <span>
                {" "}
                · <strong>{selectedBalance.usedPending}</strong> pending
                (reserved)
              </span>
            )}
            {" · "}
            pool {selectedBalance.allowed}/year
          </div>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700">
          Reason <span className="text-red-500">*</span>
        </label>
        <textarea
          value={form.reason}
          onChange={(e) => set("reason", e.target.value)}
          required
          rows={3}
          placeholder="Briefly describe the reason for leave..."
          className={`${field} resize-none`}
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-xl bg-gradient-to-b from-sky-500 to-sky-600 py-3 text-sm font-semibold text-white shadow-[0_6px_14px_-6px_rgba(14,165,233,0.55),inset_0_1px_0_rgba(255,255,255,0.25)] transition hover:from-sky-500 hover:to-sky-700 disabled:opacity-60"
      >
        {loading ? "Submitting..." : "Submit Leave Request"}
      </button>
    </form>
  );
}
