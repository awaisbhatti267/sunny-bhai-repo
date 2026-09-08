"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";

export function CompanyPayslipDownloadButton({
  payrollId,
  requestId,
  disabled,
  label = "Company format (.docx)",
  format = "docx",
}: {
  payrollId: string;
  requestId?: string | null;
  disabled?: boolean;
  label?: string;
  /** Word path (default) or fillable PDF path — Word route unchanged. */
  format?: "docx" | "pdf";
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const download = async () => {
    setBusy(true);
    setError("");
    try {
      const qs = requestId ? `?requestId=${encodeURIComponent(requestId)}` : "";
      const path =
        format === "pdf"
          ? `/api/payroll/${payrollId}/company-payslip-pdf${qs}`
          : `/api/payroll/${payrollId}/company-payslip${qs}`;
      const res = await fetch(path);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not generate company payslip");
      }
      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition") || "";
      const match = /filename="([^"]+)"/i.exec(cd);
      const filename =
        match?.[1] ||
        (format === "pdf" ? "Company-Payslip.pdf" : "Company-Payslip.docx");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setBusy(false);
    }
  };

  const pdfStyle =
    "inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50";
  const docxStyle =
    "inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50";

  return (
    <div className="print:hidden">
      <button
        type="button"
        onClick={() => void download()}
        disabled={disabled || busy}
        className={format === "pdf" ? pdfStyle : docxStyle}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        {busy ? "Preparing…" : label}
      </button>
      {error && <p className="mt-1 max-w-xs text-xs text-red-600">{error}</p>}
    </div>
  );
}
