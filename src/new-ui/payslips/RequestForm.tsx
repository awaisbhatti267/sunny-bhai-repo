"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function PayslipRequestFormClient() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({
    monthCount: 3,
    reasonType: "Bank / Loan",
    reasonText: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setSuccess("");
    if (form.reasonText.trim().length < 15) {
      setError("Please provide at least 15 characters for the reason.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/payslip-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submit failed");
      setSuccess("Request sent to HR successfully!");
      setForm((f) => ({ ...f, reasonText: "" }));
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-2xl">
      {error   && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}
      {success && <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm">{success}</div>}

      {/* Row: Months Needed + Reason Type side by side */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm text-gray-700 mb-1.5">Months Needed</label>
          <div className="relative">
            <select
              value={form.monthCount}
              onChange={(e) => setForm((f) => ({ ...f, monthCount: Number(e.target.value) }))}
              className="w-full appearance-none border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] pr-8"
            >
              <option value={1}>Last 1 Month</option>
              <option value={2}>Last 2 Months</option>
              <option value={3}>Last 3 Months</option>
            </select>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">▾</span>
          </div>
        </div>
        <div>
          <label className="block text-sm text-gray-700 mb-1.5">Reason Type</label>
          <div className="relative">
            <select
              value={form.reasonType}
              onChange={(e) => setForm((f) => ({ ...f, reasonType: e.target.value }))}
              className="w-full appearance-none border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] pr-8"
            >
              {["Bank / Loan","Visa Application","Rental Agreement","Personal Record","Other"].map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">▾</span>
          </div>
        </div>
      </div>

      {/* Valid Reason */}
      <div>
        <label className="block text-sm text-gray-700 mb-1.5">Valid Reason</label>
        <textarea
          value={form.reasonText}
          onChange={(e) => setForm((f) => ({ ...f, reasonText: e.target.value }))}
          rows={4}
          placeholder="Which institution needs it, and by when?"
          className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] resize-none"
        />
      </div>

      <button
        type="submit"
        disabled={busy}
        className="bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-6 py-2.5 rounded-xl disabled:opacity-60 transition-colors"
      >
        {busy ? "Sending..." : "Send Request to HR"}
      </button>
    </form>
  );
}
