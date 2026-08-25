"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Loader2 } from "lucide-react";

export function AutoGenerateButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const generate = async () => {
    setLoading(true); setMsg("");
    try {
      const res = await fetch("/api/alerts/auto-generate", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setMsg(data.created > 0 ? `✓ ${data.created} alert${data.created > 1 ? "s" : ""} generated` : "✓ All alerts are up to date");
      router.refresh();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {msg && <span className="text-xs text-green-600 font-medium">{msg}</span>}
      <button onClick={generate} disabled={loading}
        className="flex items-center gap-1.5 text-sm bg-purple-600 text-white rounded-lg px-3 py-2 hover:bg-purple-700 disabled:opacity-60">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        Auto-Generate
      </button>
    </div>
  );
}
