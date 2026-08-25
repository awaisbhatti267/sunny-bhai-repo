"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { PAYSLIP_REQUEST_REASONS } from "@/lib/payslip-request";

export function PayslipRequestForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [form, setForm] = useState({
    monthCount: 3,
    reasonType: "BANK_LOAN",
    reasonText: "",
  });

  async function submit() {
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const res = await fetch("/api/payslip-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submit failed");
      setOk(
        "Request sent to HR. If your reason is valid, HR will approve and provide the slips."
      );
      setForm((f) => ({ ...f, reasonText: "" }));
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <h3 className="text-sm font-semibold text-slate-800">
          Request official salary slips
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Online view only here. For bank / visa / official copies, request 1, 2
          or 3 months with a valid reason. HR approves only if the reason is
          valid.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {ok && (
        <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {ok}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Months needed
          </label>
          <select
            className="form-input min-h-[44px] text-sm"
            value={form.monthCount}
            onChange={(e) =>
              setForm((f) => ({ ...f, monthCount: Number(e.target.value) }))
            }
          >
            <option value={1}>Last 1 month</option>
            <option value={2}>Last 2 months</option>
            <option value={3}>Last 3 months</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Reason type
          </label>
          <select
            className="form-input min-h-[44px] text-sm"
            value={form.reasonType}
            onChange={(e) =>
              setForm((f) => ({ ...f, reasonType: e.target.value }))
            }
          >
            {PAYSLIP_REQUEST_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">
          Valid reason (required — be specific)
        </label>
        <textarea
          className="form-input min-h-[112px] text-sm"
          placeholder="e.g. Need last 3 months salary slips for house loan at HBL — application ref #12345."
          value={form.reasonText}
          onChange={(e) =>
            setForm((f) => ({ ...f, reasonText: e.target.value }))
          }
        />
        <p className="mt-1 text-[11px] text-slate-400">
          Vague reasons may be rejected by HR.
        </p>
      </div>

      <button
        type="button"
        disabled={busy || form.reasonText.trim().length < 15}
        onClick={() => void submit()}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-on-primary)] disabled:opacity-50"
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Send className="h-4 w-4" />
        )}
        Send request to HR
      </button>
    </div>
  );
}
