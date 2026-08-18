"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle,
  FileText,
  Trash2,
  Upload,
  Eye,
  Save,
} from "lucide-react";
import { LETTER_TYPES } from "@/lib/hr-letters";
import { LetterDocument, type LetterCompanyBrand } from "@/components/hr-letters/LetterDocument";

type Template = {
  id: string;
  name: string;
  type: string;
  subject: string;
  content: string;
};

type Props = {
  company: LetterCompanyBrand & { id: string };
  templates: Template[];
};

const SAMPLE_BODY = `Date: {{date}}

To Whom It May Concern,

This is to certify that {{name}} (Employee Code: {{emp_code}}) is employed with {{company}} as {{designation}} in the {{department}} department.

This letter is issued upon request for official purposes.

Regards,
Human Resources
{{company}}`;

export function LetterSettings({ company, templates: initial }: Props) {
  const router = useRouter();
  const headerRef = useRef<HTMLInputElement>(null);
  const footerRef = useRef<HTMLInputElement>(null);

  const [useCustom, setUseCustom] = useState(!!company.useCustomLetterhead);
  const [headerUrl, setHeaderUrl] = useState(company.letterheadHeaderUrl ?? "");
  const [footerUrl, setFooterUrl] = useState(company.letterheadFooterUrl ?? "");
  const [brandSaving, setBrandSaving] = useState(false);
  const [uploading, setUploading] = useState<"header" | "footer" | null>(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const [templates, setTemplates] = useState(initial);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    type: "CUSTOM",
    subject: "",
    content: SAMPLE_BODY,
  });
  const [tplSaving, setTplSaving] = useState(false);

  const brandPreview: LetterCompanyBrand = useMemo(
    () => ({
      ...company,
      useCustomLetterhead: useCustom,
      letterheadHeaderUrl: headerUrl || null,
      letterheadFooterUrl: footerUrl || null,
    }),
    [company, useCustom, headerUrl, footerUrl]
  );

  const previewContent = form.content
    .replace(/\{\{name\}\}/g, "Nadia Finance")
    .replace(/\{\{first_name\}\}/g, "Nadia")
    .replace(/\{\{emp_code\}\}/g, "EMP-010")
    .replace(/\{\{designation\}\}/g, "Finance Officer")
    .replace(/\{\{department\}\}/g, "Finance")
    .replace(/\{\{company\}\}/g, company.name)
    .replace(/\{\{date\}\}/g, new Date().toLocaleDateString("en-PK", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }));

  const uploadImage = async (file: File, slot: "header" | "footer") => {
    setUploading(slot);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("type", "letterhead");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      if (slot === "header") setHeaderUrl(data.url);
      else setFooterUrl(data.url);
      setUseCustom(true);
      setMsg(`${slot === "header" ? "Header" : "Footer"} uploaded — click Save branding`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(null);
    }
  };

  const saveBranding = async () => {
    setBrandSaving(true);
    setError("");
    setMsg("");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: company.id,
          useCustomLetterhead: useCustom,
          letterheadHeaderUrl: headerUrl || null,
          letterheadFooterUrl: footerUrl || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setMsg("Letterhead branding saved");
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBrandSaving(false);
    }
  };

  const startNew = () => {
    setEditingId(null);
    setForm({
      name: "",
      type: "CUSTOM",
      subject: "Certificate — {{name}}",
      content: SAMPLE_BODY,
    });
  };

  const startEdit = (t: Template) => {
    setEditingId(t.id);
    setForm({
      name: t.name,
      type: t.type,
      subject: t.subject,
      content: t.content,
    });
  };

  const saveTemplate = async () => {
    if (!form.name.trim() || !form.content.trim()) {
      setError("Template name and content are required");
      return;
    }
    setTplSaving(true);
    setError("");
    try {
      const url = editingId
        ? `/api/hr-letters/templates/${editingId}`
        : "/api/hr-letters/templates";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      const saved = data.template as Template;
      setTemplates((prev) => {
        if (editingId) {
          return prev.map((t) => (t.id === editingId ? saved : t));
        }
        return [saved, ...prev];
      });
      setEditingId(saved.id);
      setMsg(editingId ? "Template updated" : "Template created");
      router.refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setTplSaving(false);
    }
  };

  const deleteTemplate = async (id: string) => {
    if (!confirm("Delete this company template?")) return;
    const res = await fetch(`/api/hr-letters/templates/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Delete failed");
      return;
    }
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    if (editingId === id) startNew();
    setMsg("Template deleted");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}
      {msg && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <CheckCircle className="w-4 h-4" /> {msg}
        </div>
      )}

      {/* Letterhead branding */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="font-semibold text-slate-800 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" /> Company letterhead
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Import your certificate header (and optional footer). WorkNest default stays until you enable this.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={useCustom}
              onChange={(e) => setUseCustom(e.target.checked)}
              className="rounded border-slate-300"
            />
            Use company letterhead
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-medium text-slate-600 mb-2">Header image *</p>
            <input
              ref={headerRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/jpg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadImage(f, "header");
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => headerRef.current?.click()}
              disabled={!!uploading}
              className="w-full border-2 border-dashed border-slate-200 rounded-xl p-4 hover:border-blue-300 hover:bg-slate-50 text-sm text-slate-600"
            >
              {uploading === "header" ? (
                "Uploading…"
              ) : headerUrl ? (
                <span className="block space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={headerUrl} alt="Header" className="w-full h-24 object-contain" />
                  Replace header
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <Upload className="w-4 h-4" /> Upload header (PNG/JPG/WEBP)
                </span>
              )}
            </button>
            {headerUrl && (
              <button
                type="button"
                onClick={() => setHeaderUrl("")}
                className="mt-2 text-xs text-red-600 hover:underline"
              >
                Remove header
              </button>
            )}
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600 mb-2">Footer image (optional)</p>
            <input
              ref={footerRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/jpg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadImage(f, "footer");
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => footerRef.current?.click()}
              disabled={!!uploading}
              className="w-full border-2 border-dashed border-slate-200 rounded-xl p-4 hover:border-blue-300 hover:bg-slate-50 text-sm text-slate-600"
            >
              {uploading === "footer" ? (
                "Uploading…"
              ) : footerUrl ? (
                <span className="block space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={footerUrl} alt="Footer" className="w-full h-20 object-contain" />
                  Replace footer
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <Upload className="w-4 h-4" /> Upload footer (optional)
                </span>
              )}
            </button>
            {footerUrl && (
              <button
                type="button"
                onClick={() => setFooterUrl("")}
                className="mt-2 text-xs text-red-600 hover:underline"
              >
                Remove footer
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void saveBranding()}
          disabled={brandSaving || (useCustom && !headerUrl)}
          className="inline-flex items-center gap-2 bg-slate-900 text-white rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-slate-700 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {brandSaving ? "Saving…" : "Save branding"}
        </button>
        {useCustom && !headerUrl && (
          <p className="text-xs text-amber-700">
            Upload a header image before enabling company letterhead.
          </p>
        )}
      </section>

      {/* Templates + live preview */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-800">Company letter templates</h2>
            <button
              type="button"
              onClick={startNew}
              className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700"
            >
              + New template
            </button>
          </div>

          {templates.length > 0 && (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
                    editingId === t.id
                      ? "border-blue-500 bg-blue-50"
                      : "border-slate-200"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => startEdit(t)}
                    className="text-left min-w-0 flex-1"
                  >
                    <p className="font-medium text-slate-800 truncate">{t.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {t.type} · {t.subject || "No subject"}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteTemplate(t.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  Template name *
                </label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm"
                  placeholder="e.g. Acme Experience Letter"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  Maps to letter type
                </label>
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white"
                >
                  <option value="CUSTOM">CUSTOM</option>
                  {LETTER_TYPES.map((lt) => (
                    <option key={lt.type} value={lt.type}>
                      {lt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">
                Subject
              </label>
              <input
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm"
                placeholder="Experience Certificate — {{name}}"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">
                Body (paste your text; use tags)
              </label>
              <textarea
                value={form.content}
                onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                rows={12}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono leading-relaxed"
              />
              <p className="text-[11px] text-slate-500 mt-1.5 leading-5">
                Tags:{" "}
                {[
                  "{{name}}",
                  "{{emp_code}}",
                  "{{designation}}",
                  "{{department}}",
                  "{{company}}",
                  "{{date}}",
                  "{{salary}}",
                ].map((v) => (
                  <code
                    key={v}
                    className="bg-slate-100 text-blue-700 px-1 py-0.5 rounded mr-1 font-mono"
                  >
                    {v}
                  </code>
                ))}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void saveTemplate()}
              disabled={tplSaving}
              className="inline-flex items-center gap-2 bg-blue-600 text-white rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {tplSaving
                ? "Saving…"
                : editingId
                  ? "Update template"
                  : "Save template"}
            </button>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          <p className="text-sm font-semibold text-slate-800 flex items-center gap-2">
            <Eye className="w-4 h-4" /> Live preview
          </p>
          <p className="text-xs text-slate-500">
            Updates as you type. Sample employee data is used for tags.
            {useCustom
              ? " Company letterhead is active in this preview."
              : " Using WorkNest default letterhead until you enable company branding."}
          </p>
          <div className="max-h-[70vh] overflow-y-auto rounded-xl">
            <LetterDocument
              company={brandPreview}
              content={previewContent}
              compact
              meta={{
                ref: "WN-PREVIEW",
                issuedLabel: new Date().toLocaleDateString("en-PK"),
                employeeLabel: "Nadia Finance · EMP-010",
                companyName: company.name,
                showSignatures: true,
              }}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
