"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

type MarkResult = {
  marked?: number;
  emailed?: number;
  mocked?: boolean;
  due?: number;
  message?: string;
  error?: string;
};

export function MarkAlertsSentButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const mark = async (force = false) => {
    setLoading(true);
    setMsg("");
    setError("");
    const res = await apiFetch<MarkResult>(
      `/api/alerts${force ? "?force=1" : ""}`,
      { method: "PATCH" }
    );
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed");
      return;
    }
    const data = res.data;
    if ((data?.marked ?? 0) > 0) {
      setMsg(
        force
          ? `Marked ${data?.marked} alert(s) as sent (manual)`
          : `Emailed & marked ${data?.marked} alert(s)`
      );
      router.refresh();
      return;
    }
    if (data?.mocked || data?.message) {
      setError(
        data.message ||
          data.error ||
          "Email not configured — alerts were not marked sent."
      );
      return;
    }
    setMsg(`No due alerts (${data?.due ?? 0})`);
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          onClick={() => mark(false)}
          disabled={loading}
          className="text-sm bg-slate-800 text-white rounded-xl px-3 py-2 hover:bg-slate-700 disabled:opacity-50"
        >
          {loading ? "Working…" : "Send due alerts"}
        </button>
        <button
          onClick={() => mark(true)}
          disabled={loading}
          title="Mark as sent without email (when SMTP is not configured)"
          className="text-sm border border-slate-200 text-slate-700 rounded-xl px-3 py-2 hover:bg-slate-50 disabled:opacity-50"
        >
          Mark without email
        </button>
      </div>
      {msg && <p className="text-[11px] text-green-700">{msg}</p>}
      {error && <p className="text-[11px] text-red-600 max-w-xs text-right">{error}</p>}
    </div>
  );
}
