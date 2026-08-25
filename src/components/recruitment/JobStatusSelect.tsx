"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

const STATUSES = ["OPEN", "PAUSED", "CLOSED", "FILLED"];

export function JobStatusSelect({
  jobId,
  status,
}: {
  jobId: string;
  status: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [value, setValue] = useState(status);

  const change = async (next: string) => {
    if (next === value) return;
    setLoading(true);
    setError("");
    const res = await apiFetch(`/api/recruitment/${jobId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: next }),
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed");
      return;
    }
    setValue(next);
    router.refresh();
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <select
        value={value}
        onChange={(e) => change(e.target.value)}
        disabled={loading}
        className="text-sm px-3 py-1.5 rounded-full font-semibold border border-slate-200 bg-white cursor-pointer disabled:opacity-50"
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      {error && <p className="text-[11px] text-red-600">{error}</p>}
    </div>
  );
}
