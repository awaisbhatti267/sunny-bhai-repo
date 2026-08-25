"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

type MarkResult = {
  marked?: number;
  emailed?: number;
  recipients?: number;
  mocked?: boolean;
  due?: number;
  mailConfigured?: boolean;
  message?: string;
  error?: string;
};

export function MarkAlertsSentButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");

  const mark = async (force = false) => {
    setLoading(true);
    setMsg("");
    setInfo("");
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
          ? `Marked ${data?.marked} alert(s) as sent (no email)`
          : `Emailed ${data?.recipients ?? "all"} employees · marked ${data?.marked} alert(s)`
      );
      router.refresh();
      return;
    }
    if (data?.mocked || data?.mailConfigured === false) {
      setInfo(
        data.message ||
          data.error ||
          "Set RESEND_API_KEY + EMAIL_FROM in .env to email employees."
      );
      return;
    }
    if (data?.message || data?.error) {
      setError(data.message || data.error || "Failed");
      return;
    }
    setMsg(`No due alerts (${data?.due ?? 0})`);
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void mark(false)}
          disabled={loading}
          title="Email all active employees, then mark as sent"
          className="text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Sending…" : "Email all employees"}
        </button>
        <button
          type="button"
          onClick={() => void mark(true)}
          disabled={loading}
          title="Mark as sent without sending email"
          className="text-sm bg-slate-800 text-white rounded-xl px-3 py-2 hover:bg-slate-700 disabled:opacity-50"
        >
          Mark without email
        </button>
      </div>
      {msg && <p className="text-[11px] text-green-700">{msg}</p>}
      {info && (
        <p className="text-[11px] text-amber-700 max-w-sm text-right">{info}</p>
      )}
      {error && (
        <p className="text-[11px] text-red-600 max-w-sm text-right">{error}</p>
      )}
    </div>
  );
}
