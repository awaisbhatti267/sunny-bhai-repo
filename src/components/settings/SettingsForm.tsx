"use client";
import { useState, useRef } from "react";
import { CheckCircle, Upload, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";

type CompanyData = {
  id: string; name: string; email: string; currency: string;
  workingHours: number; timezone: string; industry: string; city: string;
  logo?: string | null;
};

export function SettingsForm({ company }: { company: CompanyData }) {
  const router = useRouter();
  const [form, setForm] = useState({ ...company });
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(company.logo ?? null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: string, v: string | number) => setForm(f => ({ ...f, [k]: v }));

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      setLogoPreview(data.url);
      setForm(f => ({ ...f, logo: data.url }));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setLogoUploading(false);
    }
  };

  const save = async () => {
    setLoading(true); setError(""); setSaved(false);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, logo: logoPreview, companyId: company.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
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
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}
      {saved && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <CheckCircle className="w-4 h-4" /> Settings saved successfully!
        </div>
      )}

      {/* Logo Upload */}
      <div>
        <label className="text-xs font-medium text-slate-600 block mb-2">Company Logo</label>
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden flex-shrink-0">
            {logoPreview ? (
              <Image src={logoPreview} alt="Company Logo" width={64} height={64} className="w-full h-full object-cover" unoptimized />
            ) : (
              <Upload className="w-6 h-6 text-slate-300" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-500 mb-2">Upload your company logo (PNG, JPG, SVG)</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={logoUploading}
                className="flex items-center gap-1.5 text-xs bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-100 disabled:opacity-50">
                <Upload className="w-3 h-3" />{logoUploading ? "Uploading…" : "Upload Logo"}
              </button>
              {logoPreview && (
                <button type="button" onClick={() => { setLogoPreview(null); setForm(f => ({ ...f, logo: "" })); }}
                  className="flex items-center gap-1 text-xs text-red-600 border border-red-200 px-2.5 py-1.5 rounded-lg hover:bg-red-50">
                  <X className="w-3 h-3" /> Remove
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
          </div>
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">Company Name</label>
        <input value={form.name} onChange={e => set("name", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">Company Email</label>
        <input value={form.email} onChange={e => set("email", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">Industry</label>
        <input value={form.industry} onChange={e => set("industry", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">City</label>
        <input value={form.city} onChange={e => set("city", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-slate-600 block mb-1">Currency</label>
          <select value={form.currency} onChange={e => set("currency", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            {["PKR", "USD", "AED", "GBP", "EUR"].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-slate-600 block mb-1">Working Hours/Day</label>
          <input type="number" min="1" max="24" value={form.workingHours} onChange={e => set("workingHours", Number(e.target.value))}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>
      <div>
        <label className="text-xs font-medium text-slate-600 block mb-1">Timezone</label>
        <select value={form.timezone} onChange={e => set("timezone", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
          {["Asia/Karachi", "Asia/Dubai", "Asia/Kolkata", "Europe/London", "America/New_York", "UTC"].map(t => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>
      <button onClick={save} disabled={loading}
        className="w-full bg-blue-600 text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60">
        {loading ? "Saving..." : "Save Company Settings"}
      </button>
    </div>
  );
}
