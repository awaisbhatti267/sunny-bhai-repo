"use client";
import { useState } from "react";
import { Download, Loader2 } from "lucide-react";

interface Props {
  module: string;
  from?: string;
  to?: string;
  extraParams?: Record<string, string>;
  label?: string;
}

export function ExportCSVButton({ module, from, to, extraParams = {}, label = "Export CSV" }: Props) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ module });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      for (const [k, v] of Object.entries(extraParams)) params.set(k, v);

      const res = await fetch(`/api/export?${params.toString()}`);
      if (!res.ok) throw new Error("Export failed");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const dateStr = from && to ? `_${from}_to_${to}` : from ? `_from_${from}` : "";
      a.download = `${module}${dateStr}_${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("Export failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleExport}
      disabled={loading}
      className="flex items-center gap-1.5 text-sm text-slate-600 border border-slate-200 bg-white rounded-xl px-3 py-2 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
      {loading ? "Exporting..." : label}
    </button>
  );
}
