"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Loader2, ClipboardCheck } from "lucide-react";

type Props = {
  exitId: string;
  clearanceStatus: string;
  settlementStatus: string;
  status: string;
  settlementAmount: number | null;
};

export function SeparationActions({ exitId, clearanceStatus, settlementStatus, status, settlementAmount }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState(settlementAmount?.toString() ?? "");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const update = async (payload: Record<string, unknown>) => {
    setLoading(true);
    setMsg("");
    setError("");
    const res = await fetch(`/api/separation/${exitId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setLoading(false);
    if (data.success) {
      setMsg("Updated");
      router.refresh();
    } else {
      setError(data.error || "Failed");
    }
  };

  if (status === "COMPLETED") {
    return <span className="text-xs bg-green-100 text-green-700 px-3 py-1.5 rounded-full font-semibold">Separation Completed</span>;
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <h3 className="font-semibold text-slate-800 flex items-center gap-2">
        <ClipboardCheck className="w-4 h-4 text-slate-500" /> Update Status
      </h3>
      {msg && <p className="text-xs text-green-600 font-medium">{msg}</p>}
      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-xs text-slate-500 mb-1">Clearance Status</p>
          <div className="flex gap-1.5">
            {["PENDING", "IN_PROGRESS", "COMPLETED"].map(s => (
              <button key={s} onClick={() => update({ clearanceStatus: s })} disabled={loading || clearanceStatus === s}
                className={`text-xs px-2.5 py-1.5 rounded-lg border transition-all ${clearanceStatus === s ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>
                {s.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs text-slate-500 mb-1">Settlement Status</p>
          <div className="flex gap-1.5">
            {["PENDING", "PROCESSED", "PAID"].map(s => (
              <button key={s} onClick={() => update({ settlementStatus: s })} disabled={loading || settlementStatus === s}
                className={`text-xs px-2.5 py-1.5 rounded-lg border transition-all ${settlementStatus === s ? "bg-green-600 text-white border-green-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-end gap-3 pt-2 border-t border-slate-100">
        <div className="flex-1">
          <p className="text-xs text-slate-500 mb-1">Settlement Amount</p>
          <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
        </div>
        <button onClick={() => update({ settlementAmount: amount })} disabled={loading}
          className="flex items-center gap-1.5 text-sm bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />} Save
        </button>
        <button onClick={() => update({ status: "COMPLETED" })} disabled={loading}
          className="text-sm bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50">
          Mark Complete
        </button>
      </div>
    </div>
  );
}
