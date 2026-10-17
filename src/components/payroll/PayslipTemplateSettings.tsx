"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  FileText,
  FileType,
  Loader2,
  Save,
  Upload,
  AlertTriangle,
} from "lucide-react";
import {
  PAYSLIP_TEMPLATE_VARIABLES,
  parsePayslipTemplateVariables,
} from "@/lib/payslip-templates";

type Template = {
  id: string;
  name: string;
  content: string;
  variables: string | null;
  referenceUrl: string | null;
  referenceName: string | null;
  referenceType: string | null;
  isActive: boolean;
};

type FileRef = { url: string; name: string; type: string };

type Analysis = {
  found: string[];
  known: string[];
  unknown: string[];
  missing: string[];
};

export function PayslipTemplateSettings() {
  const docxRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  const [template, setTemplate] = useState<Template | null>(null);
  const [name, setName] = useState("Company Payslip");
  const [docx, setDocx] = useState<FileRef | null>(null);
  const [pdf, setPdf] = useState<FileRef | null>(null);
  const [docxAnalysis, setDocxAnalysis] = useState<Analysis | null>(null);
  const [pdfAnalysis, setPdfAnalysis] = useState<Analysis | null>(null);
  const [busy, setBusy] = useState(true);
  const [savingDocx, setSavingDocx] = useState(false);
  const [savingPdf, setSavingPdf] = useState(false);
  const [uploadingDocx, setUploadingDocx] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [inspectingDocx, setInspectingDocx] = useState(false);
  const [inspectingPdf, setInspectingPdf] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const inspectDocx = async (file: FileRef, rawFile?: File) => {
    setInspectingDocx(true);
    try {
      // Prefer scanning the local File bytes (avoids storage/CDN quirks)
      const res = rawFile
        ? await fetch("/api/payroll/templates/inspect", {
            method: "POST",
            body: (() => {
              const form = new FormData();
              form.append("file", rawFile);
              return form;
            })(),
          })
        : await fetch("/api/payroll/templates/inspect", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(file),
          });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not inspect Word file");
      setDocxAnalysis({
        found: data.found || [],
        known: data.known || [],
        unknown: data.unknown || [],
        missing: data.missing || [],
      });
      if ((data.found || []).length === 0 && data.hint) {
        setMessage(String(data.hint));
      }
    } catch (e) {
      setDocxAnalysis(null);
      setError(e instanceof Error ? e.message : "Inspect failed");
    } finally {
      setInspectingDocx(false);
    }
  };

  const inspectPdf = async (file: FileRef) => {
    setInspectingPdf(true);
    try {
      const res = await fetch("/api/payroll/templates/inspect-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(file),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not inspect PDF fields");
      setPdfAnalysis({
        found: data.found || [],
        known: data.known || [],
        unknown: data.unknown || [],
        missing: data.missing || [],
      });
    } catch (e) {
      setPdfAnalysis(null);
      setError(e instanceof Error ? e.message : "PDF inspect failed");
    } finally {
      setInspectingPdf(false);
    }
  };

  useEffect(() => {
    fetch("/api/payroll/templates")
      .then((res) => res.json())
      .then((items: Template[]) => {
        const active = items.find((item) => item.isActive) || items[0];
        if (active) {
          setTemplate(active);
          setName(active.name);
          if (active.referenceUrl && /\.docx($|\?)/i.test(active.referenceName || active.referenceUrl)) {
            const file = {
              url: active.referenceUrl,
              name: active.referenceName || "template.docx",
              type:
                active.referenceType ||
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            };
            setDocx(file);
            void inspectDocx(file);
          }
          const pdfMeta = parsePayslipTemplateVariables(active.variables).pdf;
          if (pdfMeta?.url) {
            const file = {
              url: pdfMeta.url,
              name: pdfMeta.name || "template.pdf",
              type: pdfMeta.type || "application/pdf",
            };
            setPdf(file);
            void inspectPdf(file);
          }
        }
      })
      .catch(() => setError("Could not load payslip template"))
      .finally(() => setBusy(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uploadDocx = async (file: File) => {
    setUploadingDocx(true);
    setError("");
    setMessage("");
    setDocxAnalysis(null);
    try {
      if (!/\.docx$/i.test(file.name)) {
        throw new Error("Only .docx Word files are supported for the Word template");
      }
      const form = new FormData();
      form.append("file", file);
      form.append("type", "payslip-template");
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      const next = {
        url: data.url as string,
        name: file.name,
        type:
          file.type ||
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
      setDocx(next);
      setMessage("Word template uploaded. Review placeholders, then Save Word.");
      await inspectDocx(next, file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploadingDocx(false);
    }
  };

  const uploadPdf = async (file: File) => {
    setUploadingPdf(true);
    setError("");
    setMessage("");
    setPdfAnalysis(null);
    try {
      if (!/\.pdf$/i.test(file.name)) {
        throw new Error("Only fillable .pdf files are supported here");
      }
      const form = new FormData();
      form.append("file", file);
      form.append("type", "payslip-template");
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      const next = {
        url: data.url as string,
        name: file.name,
        type: file.type || "application/pdf",
      };
      setPdf(next);
      setMessage("Fillable PDF uploaded. Field names were scanned — then Save PDF.");
      await inspectPdf(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploadingPdf(false);
    }
  };

  const saveDocx = async () => {
    if (!docx) {
      setError("Upload a .docx salary slip template first");
      return;
    }
    setSavingDocx(true);
    setError("");
    try {
      const payload = {
        name,
        content: "DOCX_TEMPLATE",
        isActive: true,
        referenceUrl: docx.url,
        referenceName: docx.name,
        referenceType: docx.type,
        fieldMappings: null,
        // omit pdf → API keeps existing PDF in variables
      };
      const res = await fetch("/api/payroll/templates", {
        method: template ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(template ? { ...payload, id: template.id } : payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setTemplate(data.template);
      setMessage("Word template saved. Existing fillable PDF (if any) was kept.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSavingDocx(false);
    }
  };

  const savePdf = async () => {
    if (!pdf) {
      setError("Upload a fillable .pdf template first");
      return;
    }
    setSavingPdf(true);
    setError("");
    try {
      const payload = {
        name,
        isActive: true,
        pdf: { url: pdf.url, name: pdf.name, type: pdf.type },
        // omit referenceUrl → keep Word
      };
      const res = await fetch("/api/payroll/templates", {
        method: template ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          template
            ? { ...payload, id: template.id }
            : { ...payload, content: "DOCX_TEMPLATE" }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setTemplate(data.template);
      setMessage("Fillable PDF saved. Word template (if any) was kept unchanged.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSavingPdf(false);
    }
  };

  if (busy) return <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />;

  return (
    <div className="space-y-4">
      {(error || message) && (
        <p
          className={`rounded-lg border px-3 py-2 text-sm ${
            error ? "border-red-100 bg-red-50 text-red-700" : "border-emerald-100 bg-emerald-50 text-emerald-700"
          }`}
        >
          {error || message}
        </p>
      )}

      <label className="block text-xs font-medium text-slate-600 rounded-2xl border border-slate-200 bg-white p-5">
        Template name
        <input className="form-input mt-1 w-full text-sm" value={name} onChange={(e) => setName(e.target.value)} />
      </label>

      {/* Word — unchanged flow */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-slate-800">
            <FileText className="h-4 w-4 text-blue-600" /> Company payslip template (Word)
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Existing correct flow. Upload <strong>.docx</strong> with{" "}
            {"{{placeholders}}"}. Type them as <strong>plain text</strong> in Word
            (e.g. <code className="rounded bg-slate-100 px-1">{"{{employee_name}}"}</code>
            ) — not Content Controls / text boxes only. Header/footer stay as-is.
          </p>
          <a
            href="/api/payroll/templates/sample-docx"
            className="mt-2 inline-flex text-sm font-semibold text-blue-700 hover:underline"
          >
            Download sample .docx with all placeholders
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={docxRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadDocx(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => docxRef.current?.click()}
            disabled={uploadingDocx}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            {uploadingDocx ? "Uploading…" : "Upload company .docx"}
          </button>
          {docx && (
            <a href={docx.url} target="_blank" rel="noreferrer" className="truncate text-sm text-blue-700 hover:underline">
              {docx.name}
            </a>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Word placeholders</p>
          <p className="mt-2 flex flex-wrap gap-1.5">
            {PAYSLIP_TEMPLATE_VARIABLES.map((field) => (
              <code key={field} className="rounded-md bg-white px-2 py-1 text-[11px] text-slate-700 ring-1 ring-slate-200">
                {`{{${field}}}`}
              </code>
            ))}
          </p>
        </div>

        {(inspectingDocx || docxAnalysis) && (
          <AnalysisBlock
            title={inspectingDocx ? "Scanning Word…" : "Word placeholder check"}
            loading={inspectingDocx}
            analysis={docxAnalysis}
            emptyHint="No placeholders found in this file. Open your slip in Word and type {{employee_name}}, {{basic_salary}}, etc. as plain text (copy from the list above), then Save as .docx and re-upload. Or download the sample .docx and paste those tags into your design."
          />
        )}

        <button
          type="button"
          onClick={() => void saveDocx()}
          disabled={savingDocx || !name.trim() || !docx}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-on-primary)] disabled:opacity-50"
        >
          {savingDocx ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Word template
        </button>
      </section>

      {/* Fillable PDF — new, parallel */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-slate-800">
            <FileType className="h-4 w-4 text-rose-600" /> Fillable PDF template (optional)
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Does <strong>not</strong> change your Word template. Upload a PDF that already has{" "}
            <strong>AcroForm text fields</strong> (Adobe/LibreOffice). Name fields{" "}
            <code className="rounded bg-slate-100 px-1">employee_name</code>,{" "}
            <code className="rounded bg-slate-100 px-1">basic_salary</code>, etc. Set field border to none so boxes
            do not print. Logo/header/footer/colors stay; only field values update. Output is flattened PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={pdfRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadPdf(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => pdfRef.current?.click()}
            disabled={uploadingPdf}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            {uploadingPdf ? "Uploading…" : "Upload fillable .pdf"}
          </button>
          {pdf && (
            <a href={pdf.url} target="_blank" rel="noreferrer" className="truncate text-sm text-blue-700 hover:underline">
              {pdf.name}
            </a>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">PDF form field names (same keys)</p>
          <p className="mt-2 flex flex-wrap gap-1.5">
            {PAYSLIP_TEMPLATE_VARIABLES.map((field) => (
              <code key={field} className="rounded-md bg-white px-2 py-1 text-[11px] text-slate-700 ring-1 ring-slate-200">
                {field}
              </code>
            ))}
          </p>
        </div>

        {(inspectingPdf || pdfAnalysis) && (
          <AnalysisBlock
            title={inspectingPdf ? "Scanning PDF fields…" : "PDF form field check"}
            loading={inspectingPdf}
            analysis={pdfAnalysis}
            emptyHint="No fillable form fields found. Add text fields in Acrobat, then re-upload."
            showRawFound
          />
        )}

        <button
          type="button"
          onClick={() => void savePdf()}
          disabled={savingPdf || !name.trim() || !pdf}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {savingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save fillable PDF template
        </button>
      </section>
    </div>
  );
}

function AnalysisBlock({
  title,
  loading,
  analysis,
  emptyHint,
  showRawFound,
}: {
  title: string;
  loading: boolean;
  analysis: Analysis | null;
  emptyHint: string;
  showRawFound?: boolean;
}) {
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 p-4">
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Reading file…
        </div>
      ) : analysis ? (
        <div className="space-y-2 text-sm">
          <p className="flex items-start gap-2 text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            Matched {analysis.known.length} known field
            {analysis.known.length === 1 ? "" : "s"}
            {analysis.known.length > 0 ? `: ${analysis.known.join(", ")}` : ""}
          </p>
          {showRawFound && analysis.found.length > 0 && (
            <p className="text-xs text-slate-500">Raw field names: {analysis.found.join(", ")}</p>
          )}
          {analysis.missing.length > 0 && (
            <p className="flex items-start gap-2 text-amber-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Not in file (optional): {analysis.missing.join(", ")}
            </p>
          )}
          {analysis.unknown.length > 0 && (
            <p className="flex items-start gap-2 text-slate-600">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Unknown (ignored): {analysis.unknown.join(", ")}
            </p>
          )}
          {analysis.found.length === 0 && <p className="text-amber-700">{emptyHint}</p>}
        </div>
      ) : null}
    </div>
  );
}
