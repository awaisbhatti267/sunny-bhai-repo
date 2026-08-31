"use client";

import { useRouter, useSearchParams } from "next/navigation";

interface StatBox {
  label: string;
  value: number;
  status: string | null;
  color: string;
}

export function AttendanceStatsBoxes({ stats }: { stats: StatBox[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeStatus = searchParams.get("status");

  const handleStatClick = (status: string | null) => {
    const params = new URLSearchParams(searchParams);
    
    // Toggle: if clicking the same status, clear it; otherwise set it
    if (activeStatus === status) {
      params.delete("status");
    } else {
      if (status) {
        params.set("status", status);
      } else {
        params.delete("status");
      }
    }

    // Preserve other params like date range
    const queryString = params.toString();
    router.push(queryString ? `/dashboard/attendance?${queryString}` : "/dashboard/attendance");
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
      {stats.map((s) => (
        <button
          key={s.label}
          onClick={() => handleStatClick(s.status)}
          className={`rounded-xl border p-4 transition-all cursor-pointer ${
            s.status === null
              ? `${s.color} hover:shadow-md hover:border-slate-300`
              : activeStatus === s.status
                ? `${s.color} ring-2 ring-blue-500 shadow-md`
                : `${s.color} hover:shadow-md hover:opacity-75`
          }`}
          title={s.status ? `Click to filter by ${s.label.toLowerCase()}` : ""}
        >
          <p className="text-2xl font-bold text-slate-800">{s.value}</p>
          <p className="text-xs text-slate-600 mt-0.5">{s.label}</p>
        </button>
      ))}
    </div>
  );
}
