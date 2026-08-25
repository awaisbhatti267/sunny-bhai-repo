"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

type Employee = { id: string; firstName: string; lastName: string; empCode: string };

export function TrainingEnrollForm({
  courseId,
  employees,
  selfEnroll = false,
  selfEmployeeId,
}: {
  courseId: string;
  employees: Employee[];
  /** EMPLOYEE ESS: join without picking another person */
  selfEnroll?: boolean;
  selfEmployeeId?: string;
}) {
  const router = useRouter();
  const [employeeId, setEmployeeId] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const enroll = async () => {
    const targetId = selfEnroll ? selfEmployeeId : employeeId;
    if (!targetId) {
      setMsg(selfEnroll ? "No employee profile linked to your account" : "Select an employee");
      return;
    }
    setLoading(true);
    setMsg("");
    try {
      const res = await apiFetch("/api/training/enroll", {
        method: "POST",
        body: JSON.stringify({ courseId, employeeId: targetId }),
      });
      if (!res.ok) throw new Error(res.error || "Failed");
      setMsg(selfEnroll ? "You joined this course!" : "Enrolled successfully!");
      setEmployeeId("");
      router.refresh();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  if (selfEnroll) {
    return (
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5">
        <h3 className="font-semibold text-slate-800 flex items-center gap-2 mb-2">
          <UserPlus className="w-4 h-4 text-blue-600" /> Join this course
        </h3>
        <p className="text-xs text-slate-600 mb-4">
          Enroll yourself in this training. No employee selection needed.
        </p>
        {msg && (
          <p
            className={`text-xs mb-3 font-medium ${
              msg.toLowerCase().includes("join") || msg.toLowerCase().includes("success")
                ? "text-green-600"
                : "text-red-600"
            }`}
          >
            {msg}
          </p>
        )}
        <button
          type="button"
          onClick={() => void enroll()}
          disabled={loading || !selfEmployeeId}
          className="inline-flex items-center gap-1.5 text-sm bg-blue-600 text-white px-4 py-2.5 rounded-xl hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <UserPlus className="w-4 h-4" />
          )}
          {loading ? "Joining…" : "Join / Enroll me"}
        </button>
      </div>
    );
  }

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5">
      <h3 className="font-semibold text-slate-800 flex items-center gap-2 mb-4">
        <UserPlus className="w-4 h-4 text-blue-600" /> Enroll Employee
      </h3>
      {msg && (
        <p
          className={`text-xs mb-3 font-medium ${
            msg.includes("success") ? "text-green-600" : "text-red-600"
          }`}
        >
          {msg}
        </p>
      )}
      <div className="flex gap-3">
        <select
          value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}
          className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="">Select employee to enroll…</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.firstName} {e.lastName} ({e.empCode})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => void enroll()}
          disabled={loading || !employeeId}
          className="flex items-center gap-1.5 text-sm bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <UserPlus className="w-4 h-4" />
          )}{" "}
          Enroll
        </button>
      </div>
    </div>
  );
}
