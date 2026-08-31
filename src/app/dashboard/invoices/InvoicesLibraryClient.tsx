"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Eye,
  FileStack,
  FileText,
  FileUp,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { DOCUMENTS_ACCEPT } from "@/lib/upload-allowed";
import { cn } from "@/lib/utils";

type DocRow = {
  id: string;
  type: string;
  title: string;
  clientName: string;
  docNumber: string | null;
  docDate: string | null;
  amount: number | null;
  currency: string | null;
  notes: string | null;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  createdAt: string;
  uploadedBy?: { name: string | null; email: string } | null;
};

function formatDate(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatAmount(amount: number | null, currency: string | null) {
  if (amount == null) return "—";
  const cur = currency || "";
  return `${cur ? cur + " " : ""}${amount.toLocaleString(undefined, {
    maximumFractionDigits: 2,
  })}`;
}

export function InvoicesLibraryClient() {
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [type, setType] = useState<"ALL" | "INVOICE" | "QUOTATION">("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [preview, setPreview] = useState<DocRow | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const [formType, setFormType] = useState<"INVOICE" | "QUOTATION">("INVOICE");
  const [formTitle, setFormTitle] = useState("");
  const [formClient, setFormClient] = useState("");
  const [formNumber, setFormNumber] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formAmount, setFormAmount] = useState("");
  const [formCurrency, setFormCurrency] = useState("PKR");
  const [formNotes, setFormNotes] = useState("");
  const [formFile, setFormFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (type !== "ALL") params.set("type", type);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const res = await apiFetch<{ docs: DocRow[] }>(
      `/api/invoices?${params.toString()}`
    );
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to load");
      return;
    }
    setDocs(res.data?.docs || []);
  }, [q, type, from, to]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(t);
  }, [load]);

  const counts = useMemo(() => {
    let invoices = 0;
    let quotations = 0;
    for (const d of docs) {
      if (d.type === "INVOICE") invoices += 1;
      else if (d.type === "QUOTATION") quotations += 1;
    }
    return { invoices, quotations, total: docs.length };
  }, [docs]);

  async function submitUpload() {
    if (!formFile || !formClient.trim()) {
      setError("Client name and file are required");
      return;
    }
    setUploading(true);
    setError("");
    const body = new FormData();
    body.append("file", formFile);
    body.append("type", formType);
    body.append("title", formTitle.trim());
    body.append("clientName", formClient.trim());
    body.append("docNumber", formNumber.trim());
    body.append("docDate", formDate);
    body.append("amount", formAmount.trim());
    body.append("currency", formCurrency.trim());
    body.append("notes", formNotes.trim());

    const res = await fetch("/api/invoices", {
      method: "POST",
      body,
      credentials: "include",
    });
    const data = await res.json().catch(() => ({}));
    setUploading(false);
    if (!res.ok) {
      setError(data.error || "Upload failed");
      return;
    }
    setShowUpload(false);
    setFormTitle("");
    setFormClient("");
    setFormNumber("");
    setFormDate("");
    setFormAmount("");
    setFormNotes("");
    setFormFile(null);
    void load();
  }

  async function removeDoc(id: string) {
    if (!window.confirm("Delete this document?")) return;
    const res = await apiFetch(`/api/invoices/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setError(res.error || "Delete failed");
      return;
    }
    if (preview?.id === id) setPreview(null);
    void load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Admin
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FileStack className="h-7 w-7 text-sky-600" />
            Invoices & Quotations
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Upload company PDFs, search by client or date, preview and download.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowUpload(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
        >
          <Upload className="h-4 w-4" />
          Upload document
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">Showing</p>
          <p className="text-xl font-bold text-slate-900">{counts.total}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">Invoices</p>
          <p className="text-xl font-bold text-slate-900">{counts.invoices}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-xs text-slate-500">Quotations</p>
          <p className="text-xl font-bold text-slate-900">{counts.quotations}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search client, title, or doc number…"
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <select
            value={type}
            onChange={(e) =>
              setType(e.target.value as "ALL" | "INVOICE" | "QUOTATION")
            }
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
          >
            <option value="ALL">All types</option>
            <option value="INVOICE">Invoices</option>
            <option value="QUOTATION">Quotations</option>
          </select>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            title="From date"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            title="To date"
          />
        </div>
        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <p className="px-4 py-12 text-center text-sm text-slate-500">
            Loading…
          </p>
        ) : docs.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <FileText className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-700">
              No documents found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Upload an invoice or quotation, or clear filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Client</th>
                  <th className="px-4 py-3 font-semibold">Title / No.</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docs.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold",
                          d.type === "INVOICE"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-sky-50 text-sky-700"
                        )}
                      >
                        {d.type === "INVOICE" ? "Invoice" : "Quotation"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {d.clientName}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <p className="font-medium text-slate-800 truncate max-w-[220px]">
                        {d.title}
                      </p>
                      {d.docNumber && (
                        <p className="text-xs text-slate-400">#{d.docNumber}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(d.docDate)}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {formatAmount(d.amount, d.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          title="Preview"
                          onClick={() => setPreview(d)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-sky-700"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <a
                          href={d.fileUrl}
                          download={d.fileName}
                          target="_blank"
                          rel="noreferrer"
                          title="Download"
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                        <button
                          type="button"
                          title="Delete"
                          onClick={() => void removeDoc(d.id)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Upload document
              </h2>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormType("INVOICE")}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-sm font-semibold",
                    formType === "INVOICE"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 text-slate-600"
                  )}
                >
                  Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setFormType("QUOTATION")}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-sm font-semibold",
                    formType === "QUOTATION"
                      ? "border-sky-500 bg-sky-50 text-sky-800"
                      : "border-slate-200 text-slate-600"
                  )}
                >
                  Quotation
                </button>
              </div>
              <label className="block text-xs font-semibold text-slate-600">
                Client name *
                <input
                  value={formClient}
                  onChange={(e) => setFormClient(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  placeholder="e.g. UrbanServe / GulfCart Trading"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Title
                <input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  placeholder="Optional — defaults from client"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-600">
                  Doc number
                  <input
                    value={formNumber}
                    onChange={(e) => setFormNumber(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="453"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Document date
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-600">
                  Amount
                  <input
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="233305.21"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Currency
                  <input
                    value={formCurrency}
                    onChange={(e) => setFormCurrency(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <label className="block text-xs font-semibold text-slate-600">
                Notes
                <textarea
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  rows={2}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>

              <div>
                <p className="text-xs font-semibold text-slate-600 mb-1.5">
                  File (PDF / Word) *
                </p>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const f = e.dataTransfer.files?.[0];
                    if (f) setFormFile(f);
                  }}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                    formFile
                      ? "border-sky-400 bg-sky-50/80"
                      : "border-slate-200 bg-slate-50 hover:border-sky-300 hover:bg-sky-50/40"
                  )}
                >
                  <input
                    id="invoice-file-input"
                    type="file"
                    accept={DOCUMENTS_ACCEPT}
                    onChange={(e) => setFormFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                  {formFile ? (
                    <>
                      <label
                        htmlFor="invoice-file-input"
                        className="flex cursor-pointer flex-col items-center gap-3"
                      >
                        <div className="flex h-16 w-14 flex-col overflow-hidden rounded-lg border border-red-200 bg-white shadow-sm">
                          <div className="flex flex-1 items-center justify-center bg-gradient-to-b from-red-50 to-white">
                            <FileText
                              className="h-8 w-8 text-red-500"
                              strokeWidth={1.75}
                            />
                          </div>
                          <div className="bg-red-500 py-0.5 text-center text-[9px] font-bold tracking-wide text-white">
                            {formFile.name.toLowerCase().endsWith(".pdf")
                              ? "PDF"
                              : "DOC"}
                          </div>
                        </div>
                        <div className="min-w-0 max-w-full px-2">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {formFile.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {(formFile.size / 1024).toFixed(0)} KB · Click icon
                            to change
                          </p>
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() => setFormFile(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <X className="h-3 w-3" />
                        Remove
                      </button>
                    </>
                  ) : (
                    <label
                      htmlFor="invoice-file-input"
                      className="flex cursor-pointer flex-col items-center gap-3"
                    >
                      <div className="flex h-16 w-14 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-1 items-center justify-center bg-gradient-to-b from-slate-50 to-white">
                          <FileUp
                            className="h-7 w-7 text-slate-400"
                            strokeWidth={1.75}
                          />
                        </div>
                        <div className="bg-slate-400 py-0.5 text-center text-[9px] font-bold tracking-wide text-white">
                          FILE
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-700">
                          Drop PDF here or click to browse
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          PDF, DOC, DOCX · max 10 MB
                        </p>
                      </div>
                    </label>
                  )}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => void submitUpload()}
                className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
              >
                {uploading ? "Uploading…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/70 p-3 sm:p-6">
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {preview.title}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {preview.clientName}
                  {preview.docNumber ? ` · #${preview.docNumber}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={preview.fileUrl}
                  download={preview.fileName}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 min-h-0">
              {preview.mimeType.includes("pdf") ||
              preview.fileName.toLowerCase().endsWith(".pdf") ? (
                <iframe
                  title={preview.title}
                  src={preview.fileUrl}
                  className="h-full w-full min-h-[70vh]"
                />
              ) : (
                <div className="flex h-full min-h-[50vh] flex-col items-center justify-center gap-3 p-6 text-center">
                  <FileText className="h-10 w-10 text-slate-400" />
                  <p className="text-sm text-slate-600">
                    Preview not available for this file type. Download to open.
                  </p>
                  <a
                    href={preview.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-semibold text-sky-700 hover:underline"
                  >
                    Open file
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
