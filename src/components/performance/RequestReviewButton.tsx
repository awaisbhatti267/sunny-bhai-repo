"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

export function RequestReviewButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const send = async () => {
    setLoading(true);
    setMsg("");
    setError("");
    const res = await apiFetch<{ success?: boolean }>("/api/performance/request", {
      method: "POST",
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to send request");
      return;
    }
    setMsg("Review request sent to HR");
    router.refresh();
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void send()}
        disabled={loading}
        className="inline-flex items-center gap-1.5 text-sm bg-slate-900 text-white rounded-xl px-3 py-2 hover:bg-slate-700 disabled:opacity-50"
      >
        <Send className="w-4 h-4" />
        {loading ? "Sending…" : "Request review"}
      </button>
      {msg && <p className="text-[11px] text-green-700">{msg}</p>}
      {error && <p className="text-[11px] text-red-600">{error}</p>}
    </div>
  );
}
