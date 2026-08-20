"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import type { ProfileChangeFields } from "@/lib/profile-change-request";

type Defaults = {
  phone: string;
  address: string;
  city: string;
  country: string;
  gender: string;
  dateOfBirth: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
  emergencyEmail: string;
};

export function ProfileChangeRequestForm({
  defaults,
  disabled,
  reviewerLabel = "HR",
}: {
  defaults: Defaults;
  disabled?: boolean;
  /** Who reviews this request — "HR" or "Super Admin" */
  reviewerLabel?: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState(defaults);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  function set<K extends keyof Defaults>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const proposed: ProfileChangeFields = {
        phone: form.phone,
        address: form.address,
        city: form.city,
        country: form.country,
        gender: form.gender,
        dateOfBirth: form.dateOfBirth || null,
        emergency: {
          name: form.emergencyName,
          relation: form.emergencyRelation,
          phone: form.emergencyPhone,
          email: form.emergencyEmail,
        },
      };
      const res = await fetch("/api/profile-change-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposed, note: note || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit");
      setOk("Request sent to HR. Details update after approval.");
      setNote("");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (disabled) {
    return (
      <p className="text-sm text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
        You already have a pending request. Wait for HR, or cancel it below.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-800">
          Request profile update
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Send correct contact / address details. {reviewerLabel} approval saves
          them to your profile. Photo stays instant (top-right avatar).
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
        <label className="space-y-1">
          <span className="text-xs font-semibold text-slate-600">Phone</span>
          <input
            className="form-input"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-semibold text-slate-600">Gender</span>
          <select
            className="form-input"
            value={form.gender}
            onChange={(e) => set("gender", e.target.value)}
          >
            <option value="">—</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className="text-xs font-semibold text-slate-600">
            Date of birth
          </span>
          <input
            type="date"
            className="form-input"
            value={form.dateOfBirth}
            onChange={(e) => set("dateOfBirth", e.target.value)}
          />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className="text-xs font-semibold text-slate-600">Address</span>
          <input
            className="form-input"
            value={form.address}
            onChange={(e) => set("address", e.target.value)}
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-semibold text-slate-600">City</span>
          <input
            className="form-input"
            value={form.city}
            onChange={(e) => set("city", e.target.value)}
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-semibold text-slate-600">Country</span>
          <input
            className="form-input"
            value={form.country}
            onChange={(e) => set("country", e.target.value)}
          />
        </label>
      </div>

      <div className="pt-2 border-t border-slate-100">
        <p className="text-xs font-semibold text-slate-700 mb-2">
          Emergency contact
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-slate-600">Name</span>
            <input
              className="form-input"
              value={form.emergencyName}
              onChange={(e) => set("emergencyName", e.target.value)}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-slate-600">
              Relation
            </span>
            <input
              className="form-input"
              value={form.emergencyRelation}
              onChange={(e) => set("emergencyRelation", e.target.value)}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-slate-600">Phone</span>
            <input
              className="form-input"
              value={form.emergencyPhone}
              onChange={(e) => set("emergencyPhone", e.target.value)}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-slate-600">Email</span>
            <input
              type="email"
              className="form-input"
              value={form.emergencyEmail}
              onChange={(e) => set("emergencyEmail", e.target.value)}
            />
          </label>
        </div>
      </div>

      <label className="space-y-1 block">
        <span className="text-xs font-semibold text-slate-600">
          Note to {reviewerLabel} (optional)
        </span>
        <textarea
          className="form-input min-h-[72px]"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Why these details need updating…"
        />
      </label>

      <button
        type="submit"
        disabled={busy}
        className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] disabled:opacity-50"
      >
        {busy ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Send className="w-4 h-4" />
        )}
        {busy ? "Sending…" : `Send to ${reviewerLabel}`}
      </button>
    </form>
  );
}
