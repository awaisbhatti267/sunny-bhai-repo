"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, Save, Upload } from "lucide-react";
import { PAYSLIP_TEMPLATE_SAMPLE, PAYSLIP_TEMPLATE_VARIABLES } from "@/lib/payslip-templates";
import { PayslipPdfMapper } from "@/components/payroll/PayslipPdfMapper";
import type { PayslipPdfFieldMapping } from "@/lib/payslip-templates";

type Template = {
  id: string;
  name: string;
  content: string;
  fieldMappings: string | null;
  referenceUrl: string | null;
  referenceName: string | null;
  referenceType: string | null;
  isActive: boolean;
};

export function PayslipTemplateSettings() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [template, setTemplate] = useState<Template | null>(null);
  const [name, setName] = useState("Company Payslip");
  const [content, setContent] = useState(PAYSLIP_TEMPLATE_SAMPLE);
  const [fieldMappings, setFieldMappings] = useState("[]");
  const [reference, setReference] = useState<{ url: string; name: string; type: string } | null>(null);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const parsedMappings = (() => {
    try {
      const parsed = JSON.parse(fieldMappings);
      return Array.isArray(parsed) ? parsed as PayslipPdfFieldMapping[] : [];
    } catch {
      return [];
    }
  })();

  useEffect(() => {
    fetch("/api/payroll/templates")
      .then((res) => res.json())
      .then((items: Template[]) => {
        const active = items.find((item) => item.isActive) || items[0];
        if (active) {
          setTemplate(active);
          setName(active.name);
          setContent(active.content);
          setFieldMappings(active.fieldMappings || "[]");
          if (active.referenceUrl) setReference({ url: active.referenceUrl, name: active.referenceName || "Reference file", type: active.referenceType || "" });
        }
      })
      .catch(() => setError("Could not load payslip template"))
      .finally(() => setBusy(false));
  }, []);

  const uploadReference = async (file: File) => {
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("type", "payslip-template");
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setReference({ url: data.url, name: file.name, type: file.type });
      setMessage("Reference uploaded. Add placeholders below to make it mergeable.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      JSON.stringify(parsedMappings);
      const payload = { name, content, fieldMappings, isActive: true, ...(reference ? { referenceUrl: reference.url, referenceName: reference.name, referenceType: reference.type } : {}) };
      const res = await fetch("/api/payroll/templates", {
        method: template ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(template ? { ...payload, id: template.id } : payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setTemplate(data.template);
      setMessage("Payslip template saved and activated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (busy) return <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div>
        <h2 className="flex items-center gap-2 font-semibold text-slate-800"><FileText className="h-4 w-4 text-blue-600" /> Company payslip template</h2>
        <p className="mt-1 text-sm text-slate-500">Upload a visual reference, then create the mergeable layout with the placeholders below.</p>
      </div>
      {(error || message) && <p className={`rounded-lg border px-3 py-2 text-sm ${error ? "border-red-100 bg-red-50 text-red-700" : "border-emerald-100 bg-emerald-50 text-emerald-700"}`}>{error || message}</p>}
      <label className="block text-xs font-medium text-slate-600">Template name<input className="form-input mt-1 w-full text-sm" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadReference(file); e.target.value = ""; }} />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Upload className="h-4 w-4" />{uploading ? "Uploading..." : "Upload reference PDF / page"}</button>
        {reference && <a href={reference.url} target="_blank" rel="noreferrer" className="truncate text-sm text-blue-700 hover:underline">{reference.name}</a>}
      </div>
      {reference?.type === "application/pdf" && <PayslipPdfMapper url={reference.url} value={parsedMappings} onChange={(next) => setFieldMappings(JSON.stringify(next, null, 2))} />}
      <label className="block text-xs font-medium text-slate-600">Mergeable layout<textarea className="form-input mt-1 min-h-72 w-full font-mono text-xs leading-5" value={content} onChange={(e) => setContent(e.target.value)} /></label>
      {!reference && <p className="text-xs text-slate-500">Upload a PDF first, then drag boxes over the values that should change.</p>}
      <p className="text-xs text-slate-500">Available fields: {PAYSLIP_TEMPLATE_VARIABLES.map((field) => `{{${field}}}`).join(", ")}</p>
      <button type="button" onClick={() => void save()} disabled={saving || !name.trim() || !content.trim()} className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-on-primary)] disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save and activate</button>
    </section>
  );
}
