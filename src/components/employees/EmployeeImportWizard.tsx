"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import {
  IMPORT_BATCH_SIZE,
  IMPORT_FIELDS,
  type ImportField,
  type ValidatedImportRow,
} from "@/lib/employee-import";

type Step = "upload" | "map" | "preview" | "importing" | "done";

export function EmployeeImportWizard() {
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [columnMap, setColumnMap] = useState<Record<string, ImportField | "">>(
    {}
  );
  const [rows, setRows] = useState<ValidatedImportRow[]>([]);
  const [okCount, setOkCount] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState<{
    created: number;
    skipped: number;
    errors: { row: number; email?: string; error: string }[];
    createdLogins: {
      email: string;
      empCode: string;
      temporaryPassword: string;
    }[];
    managersLinked: number;
    mediaWarnings: { row: number; email?: string; detail: string }[];
  } | null>(null);

  /** Must be mapped in the UI. Dept/position auto-default on the server if missing. */
  const MAP_REQUIRED: ImportField[] = ["email", "firstName", "lastName"];

  const mappedRequired = useMemo(() => {
    const values = new Set(Object.values(columnMap).filter(Boolean));
    return MAP_REQUIRED.filter((f) => !values.has(f));
  }, [columnMap]);

  async function parseFile(f: File, map?: Record<string, ImportField | "">) {
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", f);
      if (map) fd.append("columnMap", JSON.stringify(map));
      const res = await fetch("/api/employees/import/parse", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof data.error === "string" ? data.error : "Parse failed"
        );
        return null;
      }
      setHeaders(data.headers || []);
      setColumnMap(data.columnMap || {});
      setRows(data.rows || []);
      setOkCount(data.okCount || 0);
      setErrorCount(data.errorCount || 0);
      return data as {
        columnMap: Record<string, ImportField | "">;
        okCount: number;
      };
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Parse failed");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function onUploadSelected(f: File | null) {
    if (!f) return;
    setFile(f);
    const data = await parseFile(f);
    if (data) setStep("map");
  }

  async function confirmMapping() {
    if (!file) return;
    if (mappedRequired.length) {
      setError(`Map required fields: ${mappedRequired.join(", ")}`);
      return;
    }
    const data = await parseFile(file, columnMap);
    if (data) setStep("preview");
  }

  async function runImport() {
    const valid = rows.filter((r) => r.ok && r.data);
    if (!valid.length) {
      setError("No valid rows to import");
      return;
    }
    setStep("importing");
    setBusy(true);
    setError("");
    setProgress({ done: 0, total: valid.length });

    let created = 0;
    let skipped = 0;
    const errors: { row: number; email?: string; error: string }[] = [];
    const createdLogins: {
      email: string;
      empCode: string;
      temporaryPassword: string;
    }[] = [];
    const managerLinks: { empCode: string; managerEmpCode: string }[] = [];
    const mediaWarnings: { row: number; email?: string; detail: string }[] =
      [];
    let empCodeStart: number | undefined;

    try {
      for (let i = 0; i < valid.length; i += IMPORT_BATCH_SIZE) {
        const chunk = valid.slice(i, i + IMPORT_BATCH_SIZE);
        const res = await fetch("/api/employees/import/commit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rows: chunk,
            empCodeStart,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Import batch failed");

        created += data.created || 0;
        skipped += data.skipped || 0;
        if (Array.isArray(data.errors)) errors.push(...data.errors);
        if (Array.isArray(data.createdLogins))
          createdLogins.push(...data.createdLogins);
        if (Array.isArray(data.managerLinksPending))
          managerLinks.push(...data.managerLinksPending);
        if (Array.isArray(data.mediaWarnings))
          mediaWarnings.push(...data.mediaWarnings);
        empCodeStart = data.nextEmpCodeStart;
        setProgress({
          done: Math.min(i + chunk.length, valid.length),
          total: valid.length,
        });
      }

      let managersLinked = 0;
      if (managerLinks.length) {
        const res = await fetch("/api/employees/import/commit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rows: [],
            linkManagers: true,
            managerLinks,
            empCodeStart: empCodeStart ?? 0,
          }),
        });
        const data = await res.json();
        if (res.ok) managersLinked = data.linked || 0;
      }

      setResult({
        created,
        skipped: skipped + (rows.length - valid.length),
        errors,
        createdLogins,
        managersLinked,
        mediaWarnings,
      });
      setStep("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
      setStep("preview");
    } finally {
      setBusy(false);
    }
  }

  function downloadReport() {
    if (!result) return;
    const lines = [
      "type,row,email,empCode,detail",
      ...result.createdLogins.map(
        (l) =>
          `created,,${csvEscape(l.email)},${csvEscape(l.empCode)},password=${csvEscape(l.temporaryPassword)}`
      ),
      ...result.errors.map(
        (e) =>
          `error,${e.row},${csvEscape(e.email || "")},,${csvEscape(e.error)}`
      ),
      ...(result.mediaWarnings || []).map(
        (w) =>
          `media,${w.row},${csvEscape(w.email || "")},,${csvEscape(w.detail)}`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "employee-import-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/employees"
          className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            Import employees
          </h1>
          <p className="text-sm text-slate-500">
            Upload CSV or Excel — only columns you have will be filled
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">
          {error}
        </div>
      )}

      {step === "upload" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/employees/import/template?format=csv"
              className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50"
            >
              <Download className="w-4 h-4" /> CSV template
            </a>
            <a
              href="/api/employees/import/template?format=xlsx"
              className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50"
            >
              <Download className="w-4 h-4" /> Excel template
            </a>
          </div>
          <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-2xl px-6 py-12 cursor-pointer hover:border-blue-400 hover:bg-blue-50/40">
            <FileSpreadsheet className="w-10 h-10 text-slate-400" />
            <span className="text-sm font-semibold text-slate-700">
              Drop CSV / XLSX or click to browse
            </span>
            <span className="text-xs text-slate-500">
              Required columns: email, first name, last name (department /
              position optional — default to General / Employee)
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => void onUploadSelected(e.target.files?.[0] ?? null)}
            />
          </label>
          {busy && (
            <p className="text-sm text-slate-500 flex items-center gap-2 justify-center">
              <Loader2 className="w-4 h-4 animate-spin" /> Reading file…
            </p>
          )}
        </div>
      )}

      {step === "map" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <p className="text-sm text-slate-600">
            File: <strong>{file?.name}</strong> · Match Excel columns to EmpHCM
            fields. <strong>— ignore —</strong> = that column is skipped (not
            saved). Extra form fields (photos, confirmations, blank columns) stay
            ignored. Missing department / position → General / Employee.
          </p>
          {mappedRequired.length > 0 && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Still need: {mappedRequired.join(", ")}
            </p>
          )}
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {headers.map((h) => (
              <div
                key={h}
                className="grid grid-cols-2 gap-3 items-center border-b border-slate-100 py-2"
              >
                <p className="text-sm font-medium text-slate-800 truncate">
                  {h}
                </p>
                <select
                  value={columnMap[h] || ""}
                  onChange={(e) =>
                    setColumnMap((m) => ({
                      ...m,
                      [h]: (e.target.value || "") as ImportField | "",
                    }))
                  }
                  className="border border-slate-200 rounded-lg px-2 py-1.5 text-sm bg-white"
                >
                  <option value="">— ignore —</option>
                  {IMPORT_FIELDS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                      {MAP_REQUIRED.includes(f) ? " *" : ""}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setStep("upload")}
              className="text-sm px-4 py-2 rounded-xl border border-slate-200"
            >
              Back
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void confirmMapping()}
              className="text-sm px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold disabled:opacity-50"
            >
              Preview
            </button>
          </div>
        </div>
      )}

      {step === "preview" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-semibold">
              Ready: {okCount}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-800 font-semibold">
              Errors: {errorCount}
            </span>
            <span className="text-slate-500">Total rows: {rows.length}</span>
          </div>
          <div className="max-h-80 overflow-auto border border-slate-100 rounded-xl">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 sticky top-0">
                <tr>
                  <th className="text-left px-3 py-2">Row</th>
                  <th className="text-left px-3 py-2">Status</th>
                  <th className="text-left px-3 py-2">Email</th>
                  <th className="text-left px-3 py-2">Photos</th>
                  <th className="text-left px-3 py-2">Notes</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 80).map((r) => (
                  <tr key={r.row} className="border-t border-slate-100">
                    <td className="px-3 py-1.5">{r.row}</td>
                    <td className="px-3 py-1.5">
                      {r.ok ? (
                        <span className="text-emerald-700">OK</span>
                      ) : (
                        <span className="text-red-700">Error</span>
                      )}
                    </td>
                    <td className="px-3 py-1.5 truncate max-w-[160px]">
                      {r.data?.email || "—"}
                    </td>
                    <td className="px-3 py-1.5 text-slate-600">
                      {r.data
                        ? [
                            r.data.avatarUrl ? "DP" : null,
                            r.data.cnicFrontUrl ? "CNIC-F" : null,
                            r.data.cnicBackUrl ? "CNIC-B" : null,
                          ]
                            .filter(Boolean)
                            .join(" ") || "—"
                        : "—"}
                    </td>
                    <td className="px-3 py-1.5 text-slate-500">
                      {[...r.errors, ...(r.warnings || [])].join("; ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Photos/CNIC Drive links download during import (Anyone-with-link).
            Missing department / position / salary use defaults (General /
            Employee / 0). Error rows are skipped; valid rows still import.
          </p>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setStep("map")}
              className="text-sm px-4 py-2 rounded-xl border border-slate-200"
            >
              Back
            </button>
            <button
              type="button"
              disabled={busy || okCount === 0}
              onClick={() => void runImport()}
              className="inline-flex items-center gap-1.5 text-sm px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              Import {okCount} employees
            </button>
          </div>
        </div>
      )}

      {step === "importing" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">
            Importing {progress.done} / {progress.total}…
            <span className="block text-xs font-normal text-slate-500 mt-1">
              Creating profiles and downloading Drive photos…
            </span>
          </p>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden max-w-sm mx-auto">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{
                width: `${
                  progress.total
                    ? Math.round((progress.done / progress.total) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {step === "done" && result && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2 text-emerald-700">
            <CheckCircle className="w-5 h-5" />
            <h2 className="font-bold text-lg">Import finished</h2>
          </div>
          <ul className="text-sm text-slate-700 space-y-1">
            <li>
              Created: <strong>{result.created}</strong>
            </li>
            <li>
              Skipped / errors: <strong>{result.skipped}</strong>
            </li>
            <li>
              Managers linked: <strong>{result.managersLinked}</strong>
            </li>
            {result.mediaWarnings.length > 0 && (
              <li className="text-amber-700">
                Photo warnings: <strong>{result.mediaWarnings.length}</strong>{" "}
                (employee still created; re-upload photos manually if needed)
              </li>
            )}
          </ul>
          {result.mediaWarnings.length > 0 && (
            <ul className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 max-h-32 overflow-auto space-y-1">
              {result.mediaWarnings.slice(0, 20).map((w, i) => (
                <li key={`${w.row}-${i}`}>
                  Row {w.row}
                  {w.email ? ` (${w.email})` : ""}: {w.detail}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadReport}
              className="inline-flex items-center gap-1.5 text-sm px-3 py-2 rounded-xl border border-slate-200 font-medium"
            >
              <Download className="w-4 h-4" /> Download report CSV
            </button>
            <Link
              href="/dashboard/employees"
              className="inline-flex items-center gap-1.5 text-sm px-3 py-2 rounded-xl bg-blue-600 text-white font-semibold"
            >
              Back to employees
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function csvEscape(s: string) {
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
