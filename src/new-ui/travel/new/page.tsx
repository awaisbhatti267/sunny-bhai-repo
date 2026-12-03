"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Upload } from "lucide-react";

const TRANSPORTS = ["Air", "Road", "Train", "Bus", "Car", "Other"];

export default function NewTravelRequestPage() {
  const router = useRouter();
  const today  = new Date().toISOString().slice(0, 10);
  const later  = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    destination:   "",
    transport:     "Air",
    departureDate: today,
    returnDate:    later,
    estimatedCost: "0",
    purpose:       "",
    notes:         "",
    accommodation: "",
  });
  const [receipt,   setReceipt]   = useState("");
  const [uploading, setUploading] = useState(false);
  const [busy,      setBusy]      = useState(false);
  const [error,     setError]     = useState("");

  async function uploadReceipt(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("type", "documents");
      const res  = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setReceipt(data.url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!form.destination.trim()) { setError("Destination is required"); return; }
    setBusy(true);
    try {
      const res  = await fetch("/api/travel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination:   form.destination,
          transport:     form.transport,
          departureDate: form.departureDate,
          returnDate:    form.returnDate || undefined,
          estimatedCost: parseFloat(form.estimatedCost) || 0,
          purpose:       form.purpose || undefined,
          notes:         form.notes   || undefined,
          accommodation: form.accommodation || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submit failed");
      router.push("/dashboard/travel");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">

      {/* Back link */}
      <Link href="/dashboard/travel" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back To Travel Management
      </Link>

      {/* Form card */}
      <div className="bg-white border border-gray-100 rounded-xl p-6">
        <h1 className="text-xl font-bold text-gray-900 mb-5">New Travel Request</h1>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm mb-4">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Destination + Transport */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">Destination</label>
              <input
                type="text"
                value={form.destination}
                onChange={(e) => setForm((f) => ({ ...f, destination: e.target.value }))}
                placeholder="e.g. Lahore"
                required
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">Transport</label>
              <div className="relative">
                <select
                  value={form.transport}
                  onChange={(e) => setForm((f) => ({ ...f, transport: e.target.value }))}
                  className="w-full appearance-none border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] pr-8"
                >
                  {TRANSPORTS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">▾</span>
              </div>
            </div>
          </div>

          {/* From + To */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">From</label>
              <input
                type="date"
                value={form.departureDate}
                onChange={(e) => setForm((f) => ({ ...f, departureDate: e.target.value }))}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">To</label>
              <input
                type="date"
                value={form.returnDate}
                onChange={(e) => setForm((f) => ({ ...f, returnDate: e.target.value }))}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
              />
            </div>
          </div>

          {/* Estimated Cost */}
          <div>
            <label className="block text-sm text-gray-700 mb-1.5">Estimated Cost (Rs)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.estimatedCost}
              onChange={(e) => setForm((f) => ({ ...f, estimatedCost: e.target.value }))}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
            />
          </div>

          {/* Receipt Upload */}
          <div>
            <label className="block text-sm text-gray-700 mb-1.5">Receipt Upload</label>
            <label className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 cursor-pointer hover:border-[#FFB900] hover:bg-amber-50/20 transition-colors">
              <Upload className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="text-sm text-gray-400">
                {receipt ? receipt.split("/").pop() : "Attach the receipt"}
              </span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                disabled={uploading}
                onChange={(e) => { if (e.target.files?.[0]) uploadReceipt(e.target.files[0]); }}
              />
            </label>
          </div>

          {/* Purpose */}
          <div>
            <label className="block text-sm text-gray-700 mb-1.5">Purpose</label>
            <textarea
              value={form.purpose}
              onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))}
              rows={4}
              placeholder="Client meeting, audit, training..."
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] resize-none"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-3 pt-1 justify-end">
            <button
              type="submit"
              disabled={busy || uploading}
              className="bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-6 py-2.5 rounded-xl disabled:opacity-60 transition-colors"
            >
              {busy ? "Submitting..." : "Submit Expense Claim"}
            </button>
            <Link href="/dashboard/travel" className="text-sm text-gray-500 hover:text-gray-700">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
