"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Paperclip, Send, X } from "lucide-react";
import { REGULARIZATION_REASONS } from "@/lib/attendance-regularization";

/** Minutes between HH:mm → hours (0.5 step friendly). */
function hoursBetween(from: string, to: string): number | null {
  if (!from || !to) return null;
  const [fh, fm] = from.split(":").map(Number);
  const [th, tm] = to.split(":").map(Number);
  if ([fh, fm, th, tm].some((n) => Number.isNaN(n))) return null;
  const mins = th * 60 + tm - (fh * 60 + fm);
  if (mins <= 0) return null;
  return Math.round((mins / 60) * 100) / 100;
}

export function RegularizationRequestForm({
  defaultDate,
}: {
  defaultDate?: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const today = new Date().toISOString().slice(0, 10);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [form, setForm] = useState({
    date: defaultDate || today,
    reasonType: "SEMINAR",
    reasonText: "",
    /** From – To period that needs credit / correction */
    fromTime: "13:00",
    toTime: "14:00",
    applyTo: "WEB" as "WEB" | "PHYSICAL" | "BOTH",
  });

  const creditHours = hoursBetween(form.fromTime, form.toTime);

  async function uploadEvidence(file: File) {
    if (attachments.length >= 5) {
      setError("Max 5 attachments");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("type", "documents");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
      setAttachments((a) => [...a, data.url]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function submit() {
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      if (!form.fromTime || !form.toTime) {
        throw new Error("Select from time and to time");
      }
      if (!creditHours || creditHours <= 0) {
        throw new Error("To time must be after from time");
      }

      const res = await fetch("/api/attendance/regularization", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: form.date,
          reasonType: form.reasonType,
          reasonText: form.reasonText,
          // Store the period employee claims (is time se is time tak)
          requestedCheckIn: form.fromTime,
          requestedCheckOut: form.toTime,
          creditHours,
          applyTo: form.applyTo,
          attachmentUrls: attachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submit failed");
      setOk("Request sent to HR. You will be notified after review.");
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
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-800">
          Request attendance correction
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Tell HR the period that was missed (from – to), attach proof. HR
          approves so salary is not wrongly cut.
        </p>
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {error}
        </div>
      )}
      {ok && (
        <div className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2">
          {ok}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-slate-600 block mb-1">
            Date
          </label>
          <input
            type="date"
            className="form-input text-sm"
            value={form.date}
            max={today}
            onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-600 block mb-1">
            Reason
          </label>
          <select
            className="form-input text-sm"
            value={form.reasonType}
            onChange={(e) =>
              setForm((f) => ({ ...f, reasonType: e.target.value }))
            }
          >
            {REGULARIZATION_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-slate-600 block mb-1">
            From time
          </label>
          <input
            type="time"
            className="form-input text-sm"
            value={form.fromTime}
            onChange={(e) =>
              setForm((f) => ({ ...f, fromTime: e.target.value }))
            }
          />
        </div>
        <div>
          <label className="text-xs font-medium text-slate-600 block mb-1">
            To time
          </label>
          <input
            type="time"
            className="form-input text-sm"
            value={form.toTime}
            onChange={(e) => setForm((f) => ({ ...f, toTime: e.target.value }))}
          />
        </div>

        <div className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-600">
          Period: <strong>{form.fromTime || "—"}</strong> →{" "}
          <strong>{form.toTime || "—"}</strong>
          {creditHours != null ? (
            <>
              {" "}
              · Auto credit: <strong>{creditHours}h</strong>
            </>
          ) : (
            <span className="text-amber-700"> · To time must be after From</span>
          )}
          <span className="block text-slate-400 mt-0.5">
            Example: seminar 1:00 PM – 2:00 PM → From 13:00, To 14:00
          </span>
        </div>

        <div>
          <label className="text-xs font-medium text-slate-600 block mb-1">
            Apply to
          </label>
          <select
            className="form-input text-sm"
            value={form.applyTo}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                applyTo: e.target.value as "WEB" | "PHYSICAL" | "BOTH",
              }))
            }
          >
            <option value="WEB">Web attendance</option>
            <option value="PHYSICAL">Physical / gate</option>
            <option value="BOTH">Both</option>
          </select>
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">
          Explain (required)
        </label>
        <textarea
          className="form-input text-sm min-h-[88px]"
          placeholder="e.g. Seminar on third floor from 1PM to 2PM."
          value={form.reasonText}
          onChange={(e) =>
            setForm((f) => ({ ...f, reasonText: e.target.value }))
          }
        />
      </div>

      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">
          Evidence (screenshot from PM / TL / calendar)
        </label>
        <div className="flex flex-wrap gap-2 items-center">
          <button
            type="button"
            disabled={uploading || attachments.length >= 5}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Paperclip className="w-3.5 h-3.5" />
            )}
            Attach file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void uploadEvidence(f);
            }}
          />
          {attachments.map((url) => (
            <span
              key={url}
              className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-lg bg-slate-100 text-slate-700"
            >
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="underline max-w-[140px] truncate"
              >
                Evidence
              </a>
              <button
                type="button"
                onClick={() =>
                  setAttachments((a) => a.filter((u) => u !== url))
                }
                className="text-slate-400 hover:text-red-600"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={busy || form.reasonText.trim().length < 10}
        onClick={() => void submit()}
        className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2.5 rounded-xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] disabled:opacity-50"
      >
        {busy ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Send className="w-4 h-4" />
        )}
        Submit to HR
      </button>
    </div>
  );
}
