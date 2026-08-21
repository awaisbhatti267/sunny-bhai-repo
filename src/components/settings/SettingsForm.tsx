"use client";
import { useState, useRef } from "react";
import { CheckCircle, Upload, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  BRAND_PRESETS,
  DEFAULT_PRIMARY,
  DEFAULT_SECONDARY,
  normalizeHex,
} from "@/lib/brand";

type CompanyData = {
  id: string;
  name: string;
  email: string;
  currency: string;
  workingHours: number;
  timezone: string;
  industry: string;
  city: string;
  logo?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
};

export function SettingsForm({ company }: { company: CompanyData }) {
  const router = useRouter();
  const { update: updateSession } = useSession();
  const [form, setForm] = useState({
    ...company,
    primaryColor: normalizeHex(company.primaryColor, DEFAULT_PRIMARY),
    secondaryColor: normalizeHex(company.secondaryColor, DEFAULT_SECONDARY),
  });
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(
    company.logo ?? null
  );
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: string, v: string | number) =>
    setForm((f) => ({ ...f, [k]: v }));

  /** Persist logo + refresh JWT so sidebar shows it immediately. */
  const persistLogo = async (logoUrl: string | null) => {
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyId: company.id, logo: logoUrl ?? "" }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Failed to save logo");
    await updateSession();
    router.refresh();
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("type", "avatar");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      setLogoPreview(data.url);
      setForm((f) => ({ ...f, logo: data.url }));
      await persistLogo(data.url);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setLogoUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async () => {
    setLoading(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          logo: logoPreview,
          companyId: company.id,
          primaryColor: normalizeHex(form.primaryColor, DEFAULT_PRIMARY),
          secondaryColor: normalizeHex(form.secondaryColor, DEFAULT_SECONDARY),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await updateSession();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}
      {saved && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <CheckCircle className="w-4 h-4" /> Settings saved successfully!
        </div>
      )}

      {/* Logo Upload */}
      <div>
        <label className="text-xs font-medium text-slate-600 block mb-2">
          Company Logo
        </label>
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden flex-shrink-0">
            {logoPreview ? (
              <Image
                src={logoPreview}
                alt="Company Logo"
                width={64}
                height={64}
                className="w-full h-full object-contain bg-white p-1"
                unoptimized
              />
            ) : (
              <Upload className="w-6 h-6 text-slate-300" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-500 mb-2">
              Upload PNG, JPG, or WebP — applies to the sidebar as soon as it
              uploads
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={logoUploading}
                className="flex items-center gap-1.5 text-xs bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] border border-[var(--brand-primary)]/20 px-3 py-1.5 rounded-lg hover:opacity-90 disabled:opacity-50"
              >
                <Upload className="w-3 h-3" />
                {logoUploading ? "Uploading…" : "Upload Logo"}
              </button>
              {logoPreview && (
                <button
                  type="button"
                  onClick={async () => {
                    setError("");
                    setLogoUploading(true);
                    try {
                      setLogoPreview(null);
                      setForm((f) => ({ ...f, logo: "" }));
                      await persistLogo(null);
                    } catch (e: unknown) {
                      setError(
                        e instanceof Error ? e.message : "Failed to remove logo"
                      );
                    } finally {
                      setLogoUploading(false);
                    }
                  }}
                  disabled={logoUploading}
                  className="flex items-center gap-1 text-xs text-red-600 border border-red-200 px-2.5 py-1.5 rounded-lg hover:bg-red-50 disabled:opacity-50"
                >
                  <X className="w-3 h-3" /> Remove
                </button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif"
              className="hidden"
              onChange={handleLogoUpload}
            />
          </div>
        </div>
      </div>

      {/* Brand colors — HR / Admin only (this form is Company tab) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-3">
        <div>
          <p className="text-xs font-semibold text-slate-700">Brand colors</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Applies to the whole company (buttons, sidebar, accents). Only HR /
            Admin can change this.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">
              Primary
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.primaryColor}
                onChange={(e) =>
                  set("primaryColor", e.target.value.toUpperCase())
                }
                className="h-9 w-11 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                title="Primary color"
              />
              <input
                value={form.primaryColor}
                onChange={(e) => set("primaryColor", e.target.value.toUpperCase())}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary-ring)]"
                placeholder="#2563EB"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">
              Secondary
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.secondaryColor}
                onChange={(e) =>
                  set("secondaryColor", e.target.value.toUpperCase())
                }
                className="h-9 w-11 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                title="Secondary color"
              />
              <input
                value={form.secondaryColor}
                onChange={(e) =>
                  set("secondaryColor", e.target.value.toUpperCase())
                }
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary-ring)]"
                placeholder="#0F172A"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {BRAND_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() =>
                setForm((f) => ({
                  ...f,
                  primaryColor: p.primary,
                  secondaryColor: p.secondary,
                }))
              }
              className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50"
              title={p.label}
            >
              <span
                className="h-3 w-3 rounded-full ring-1 ring-black/10"
                style={{ background: p.primary }}
              />
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              setForm((f) => ({
                ...f,
                primaryColor: DEFAULT_PRIMARY,
                secondaryColor: DEFAULT_SECONDARY,
              }))
            }
            className="text-[11px] font-medium px-2 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-white"
          >
            Reset defaults
          </button>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <span
            className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--brand-on-primary)]"
            style={{ background: form.primaryColor }}
          >
            Primary button
          </span>
          <span
            className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={{
              background: form.secondaryColor,
              color: "#fff",
            }}
          >
            Sidebar
          </span>
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">
          Company Name
        </label>
        <input
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary-ring)]"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">
          Company Email
        </label>
        <input
          value={form.email}
          onChange={(e) => set("email", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary-ring)]"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">
          Industry
        </label>
        <input
          value={form.industry}
          onChange={(e) => set("industry", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary-ring)]"
        />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">
          City
        </label>
        <input
          value={form.city}
          onChange={(e) => set("city", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary-ring)]"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-slate-600 block mb-1">
            Currency
          </label>
          <select
            value={form.currency}
            onChange={(e) => set("currency", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary-ring)]"
          >
            {["PKR", "USD", "AED", "GBP", "EUR"].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-slate-600 block mb-1">
            Working Hours/Day
          </label>
          <input
            type="number"
            min="1"
            max="24"
            value={form.workingHours}
            onChange={(e) => set("workingHours", Number(e.target.value))}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary-ring)]"
          />
        </div>
      </div>
      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">
          Timezone
        </label>
        <select
          value={form.timezone}
          onChange={(e) => set("timezone", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary-ring)]"
        >
          {[
            "Asia/Karachi",
            "Asia/Dubai",
            "Asia/Kolkata",
            "Europe/London",
            "America/New_York",
            "UTC",
          ].map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <button
        onClick={save}
        disabled={loading}
        className="w-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] rounded-xl py-2.5 text-sm font-semibold hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
      >
        {loading ? "Saving..." : "Save Company Settings"}
      </button>
    </div>
  );
}
