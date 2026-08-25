"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

const PIPELINE = [
  "NEW",
  "SCREENING",
  "INTERVIEW",
  "TECHNICAL",
  "OFFER",
  "HIRED",
  "REJECTED",
];

const colors: Record<string, string> = {
  NEW: "bg-slate-100 text-slate-700",
  SCREENING: "bg-yellow-100 text-yellow-700",
  INTERVIEW: "bg-blue-100 text-blue-700",
  TECHNICAL: "bg-purple-100 text-purple-700",
  OFFER: "bg-orange-100 text-orange-700",
  HIRED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
};

type HireResult = {
  success?: boolean;
  hiredEmployee?: { id: string; firstName: string; lastName: string } | null;
};

export function ApplicationStatusSelect({
  appId,
  status,
}: {
  appId: string;
  status: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hireMsg, setHireMsg] = useState("");
  const [hiredId, setHiredId] = useState<string | null>(null);

  const change = async (newStatus: string) => {
    if (newStatus === status) return;
    setLoading(true);
    setError("");
    setHireMsg("");
    setHiredId(null);

    const res = await apiFetch<HireResult>(`/api/applications/${appId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: newStatus }),
    });

    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to update status");
      return;
    }

    if (newStatus === "HIRED") {
      if (res.data?.hiredEmployee?.id) {
        setHiredId(res.data.hiredEmployee.id);
        setHireMsg(
          `Hired: ${res.data.hiredEmployee.firstName} ${res.data.hiredEmployee.lastName}`
        );
      } else {
        setHireMsg(
          "Status set to HIRED. Employee may already exist or no position was available."
        );
      }
    }

    router.refresh();
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <select
        value={status}
        onChange={(e) => change(e.target.value)}
        disabled={loading}
        className={`text-xs px-2.5 py-1.5 rounded-lg border-0 font-semibold cursor-pointer disabled:opacity-50 ${colors[status] ?? "bg-slate-100 text-slate-700"}`}
      >
        {PIPELINE.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      {error && (
        <p className="text-[11px] text-red-600 max-w-[200px] text-right">{error}</p>
      )}
      {hireMsg && (
        <p className="text-[11px] text-green-700 max-w-[220px] text-right">
          {hireMsg}
          {hiredId && (
            <>
              {" "}
              <Link
                href={`/dashboard/employees/${hiredId}`}
                className="underline font-medium"
              >
                View profile
              </Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}
