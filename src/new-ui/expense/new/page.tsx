"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Upload } from "lucide-react";

const CATEGORIES = [
  { value: "TRAVEL",        label: "Travel" },
  { value: "FOOD",          label: "Food" },
  { value: "MEDICAL",       label: "Medical" },
  { value: "ACCOMMODATION", label: "Accommodation" },
  { value: "COMMUNICATION", label: "Communication" },
  { value: "SOFTWARE",      label: "Software" },
  { value: "OTHER",         label: "Other" },
];

const CURRENCIES = ["PKR", "USD", "EUR", "GBP", "AED", "SAR"];

export default function NewExpensePageClient() {
  const router = useRouter();
  const today  = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    category:    "TRAVEL",
    expenseDate: today,
    title:       "",
    amount:      "0.0",
    currency:    "PKR",
    description: "",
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
    setBusy(true);
    try {
      const res  = await fetch("/api/expense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category:    form.category,
          title:       form.title,
          amount:      parseFloat(form.amount) || 0,
          currency:    form.currency,
          expenseDate: form.expenseDate,
          description: form.description,
          receipt:     receipt || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submit failed");
      router.push("/dashboard/expense");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">

      {/* Back link */}
      <Link href="/dashboard/expense" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back To Expenses
      </Link>

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">Submit Expense Claim</h1>
        <p className="text-sm text-gray-400 mt-0.5">Submit an expense for yourself</p>
      </div>

      {/* Form card */}
      <div className="bg-white border border-gray-100 rounded-xl p-6">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm mb-4">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Category + Expense Date */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">Category</label>
              <div className="relative">
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full appearance-none border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] pr-8"
                >
                  {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">▾</span>
              </div>
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">Expense Date</label>
              <input
                type="date"
                value={form.expenseDate}
                onChange={(e) => setForm((f) => ({ ...f, expenseDate: e.target.value }))}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
              />
            </div>
          </div>

          {/* Expense Title */}
          <div>
            <label className="block text-sm text-gray-700 mb-1.5">Expense Title</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. client visit - Karachi"
              required
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
            />
          </div>

          {/* Amount + Currency */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">Amount</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1.5">Currency</label>
              <div className="relative">
                <select
                  value={form.currency}
                  onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                  className="w-full appearance-none border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] pr-8"
                >
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">▾</span>
              </div>
            </div>
          </div>

          {/* Receipt Upload */}
          <div>
            <label className="block text-sm text-gray-700 mb-1.5">Receipt Upload</label>
            <label className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-3 cursor-pointer hover:border-[#FFB900] hover:bg-amber-50/20 transition-colors">
              <Upload className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="text-sm text-gray-400">
                {receipt ? receipt.split("/").pop() : "Attach the receipt, or browse — required for claims above Rs 2,000"}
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

          {/* Description */}
          <div>
            <label className="block text-sm text-gray-700 mb-1.5">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={4}
              placeholder="What was this for, and who approved it?"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] resize-none"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={busy || uploading}
              className="bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-6 py-2.5 rounded-xl disabled:opacity-60 transition-colors"
            >
              {busy ? "Submitting..." : "Submit Expense Claim"}
            </button>
            <Link href="/dashboard/expense" className="text-sm text-gray-500 hover:text-gray-700 px-4 py-2.5">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
