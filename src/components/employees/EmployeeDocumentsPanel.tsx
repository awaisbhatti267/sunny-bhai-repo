"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Trash2, Upload } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import {
  DOCUMENTS_ACCEPT,
  DOCUMENTS_UPLOAD_HINT,
} from "@/lib/upload-allowed";

type Doc = {
  id: string;
  type: string;
  name: string;
  fileUrl: string;
  expiryDate: string | Date | null;
};

const DOC_TYPES = [
  "OFFER_LETTER",
  "CONTRACT",
  "NDA",
  "CERTIFICATE",
  "ID_CARD",
  "RESUME",
  "OTHER",
];

export function EmployeeDocumentsPanel({
  employeeId,
  initialDocs,
}: {
  employeeId: string;
  initialDocs: Doc[];
}) {
  const router = useRouter();
  const [docs, setDocs] = useState(initialDocs);
  const [type, setType] = useState("CONTRACT");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError("");

    const form = new FormData();
    form.append("file", file);
    form.append("type", type);
    form.append("name", file.name);

    const res = await fetch(`/api/employees/${employeeId}/documents`, {
      method: "POST",
      credentials: "same-origin",
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    e.target.value = "";

    if (!res.ok) {
      setError(data.error || "Upload failed");
      return;
    }
    if (data.document) setDocs((d) => [data.document, ...d]);
    router.refresh();
  };

  const remove = async (documentId: string) => {
    setLoading(true);
    setError("");
    const res = await apiFetch(
      `/api/employees/${employeeId}/documents?documentId=${documentId}`,
      { method: "DELETE" }
    );
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Delete failed");
      return;
    }
    setDocs((d) => d.filter((x) => x.id !== documentId));
    router.refresh();
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
          <FileText className="w-4 h-4 text-blue-600" /> Documents
        </h3>
        <div className="flex items-center gap-2">
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2 py-1.5"
          >
            {DOC_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <label className="text-xs bg-blue-600 text-white rounded-lg px-3 py-1.5 cursor-pointer hover:bg-blue-700 inline-flex items-center gap-1">
            <Upload className="w-3.5 h-3.5" />
            {loading ? "Uploading..." : "Upload"}
            <input
              type="file"
              accept={DOCUMENTS_ACCEPT}
              className="hidden"
              disabled={loading}
              onChange={upload}
            />
          </label>
        </div>
      </div>

      <p className="text-[11px] text-slate-500">
        Accepted: {DOCUMENTS_UPLOAD_HINT} (max 10MB)
      </p>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {docs.length === 0 ? (
        <p className="text-sm text-slate-500">No documents uploaded yet.</p>
      ) : (
        <ul className="space-y-2">
          {docs.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center justify-between gap-2 text-sm border border-slate-100 rounded-xl px-3 py-2"
            >
              <div className="min-w-0">
                <a
                  href={doc.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-blue-600 hover:underline truncate block"
                >
                  {doc.name}
                </a>
                <p className="text-xs text-slate-500">
                  {doc.type.replace(/_/g, " ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => remove(doc.id)}
                disabled={loading}
                className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-50"
                title="Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
