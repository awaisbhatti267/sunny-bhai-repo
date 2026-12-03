"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { REGULARIZATION_REASONS } from "@/lib/attendance-regularization";
import { Upload, X } from "lucide-react";

function hoursBetween(from: string, to: string): number | null {
  if (!from || !to) return null;
  const [fh, fm] = from.split(":").map(Number);
  const [th, tm] = to.split(":").map(Number);
  if ([fh, fm, th, tm].some((n) => Number.isNaN(n))) return null;
  const mins = th * 60 + tm - (fh * 60 + fm);
  if (mins <= 0) return null;
  return Math.round((mins / 60) * 100) / 100;
}

export function RegForm() {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    date: today,
    fromTime: "09:30",
    toTime: "17:00",
    reasonType: "SYSTEM_ISSUE",
    applyTo: "WEB" as "WEB" | "PHYSICAL" | "BOTH",
    reasonText: "",
  });

  const creditHours = hoursBetween(form.fromTime, form.toTime);

  async function uploadFile(file: File) {
    if (attachments.length >= 5) { setError("Max 5 attachments"); return; }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("type", "documents");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setAttachments((a) => [...a, data.url]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setSuccess("");
    if (!creditHours || creditHours <= 0) { setError("To time must be after from time"); return; }
    if (form.reasonText.trim().length < 10) { setError("Explanation must be at least 10 characters"); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/attendance/regularization", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: form.date,
          reasonType: form.reasonType,
          reasonText: form.reasonText,
          requestedCheckIn: form.fromTime,
          requestedCheckOut: form.toTime,
          creditHours,
          applyTo: form.applyTo,
          attachmentUrls: attachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submit failed");
      setSuccess("Request sent to HR. You will be notified after review.");
      setForm((f) => ({ ...f, reasonText: "" }));
      setAttachments([]);
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}
      {success && <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm">{success}</div>}

      {/* Row 1: Date, From Time, To Time */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Date</label>
          <div className="relative">
            <input
              type="date"
              value={form.date}
              max={today}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">From Time</label>
          <input
            type="time"
            value={form.fromTime}
            onChange={(e) => setForm((f) => ({ ...f, fromTime: e.target.value }))}
            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">To Time</label>
          <input
            type="time"
            value={form.toTime}
            onChange={(e) => setForm((f) => ({ ...f, toTime: e.target.value }))}
            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
          />
        </div>
      </div>

      {/* Row 2: Reason, Apply To */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Reason</label>
          <select
            value={form.reasonType}
            onChange={(e) => setForm((f) => ({ ...f, reasonType: e.target.value }))}
            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
          >
            {REGULARIZATION_REASONS.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Apply To</label>
          <select
            value={form.applyTo}
            onChange={(e) => setForm((f) => ({ ...f, applyTo: e.target.value as "WEB" | "PHYSICAL" | "BOTH" }))}
            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900]"
          >
            <option value="WEB">Web Attendance</option>
            <option value="PHYSICAL">Physical / Gate</option>
            <option value="BOTH">Both</option>
          </select>
        </div>
      </div>

      {/* Explanation */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Explanation</label>
        <textarea
          value={form.reasonText}
          onChange={(e) => setForm((f) => ({ ...f, reasonText: e.target.value }))}
          rows={4}
          placeholder="Briefly explain what happened so your manager can approve quickly."
          className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#FFB900]/30 focus:border-[#FFB900] resize-none"
        />
        <p className="text-xs text-gray-400 mt-1">Requests are reviewed by your reporting manager, then HR.</p>
      </div>

      {/* Evidence / Attachment */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Evidence / Attachment</label>
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-xl p-5 cursor-pointer hover:border-[#FFB900] hover:bg-amber-50/30 transition-colors">
          <Upload className="w-5 h-5 text-gray-400 mb-2" />
          <span className="text-sm text-gray-500">
            Drop a screenshot or email, or browse — PNG, JPG, PDF up to 5 MB
          </span>
          <input
            type="file"
            accept="image/*,.pdf"
            className="hidden"
            disabled={uploading || attachments.length >= 5}
            onChange={(e) => { if (e.target.files?.[0]) uploadFile(e.target.files[0]); }}
          />
        </label>
        {attachments.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {attachments.map((url, i) => (
              <div key={i} className="flex items-center gap-1 bg-gray-100 rounded-lg px-2 py-1 text-xs text-gray-600">
                <span className="truncate max-w-32">{url.split("/").pop()}</span>
                <button type="button" onClick={() => setAttachments((a) => a.filter((_, j) => j !== i))}>
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Buttons */}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={busy || uploading}
          className="bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-6 py-2.5 rounded-xl disabled:opacity-60 transition-colors"
        >
          {busy ? "Submitting..." : "Submit to HR"}
        </button>
        <button
          type="button"
          onClick={() => { setForm({ date: today, fromTime: "09:30", toTime: "17:00", reasonType: "SYSTEM_ISSUE", applyTo: "WEB", reasonText: "" }); setAttachments([]); setError(""); setSuccess(""); }}
          className="text-sm text-gray-500 hover:text-gray-700 px-4 py-2.5"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}


