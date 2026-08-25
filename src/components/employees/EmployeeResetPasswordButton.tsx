"use client";

import { useState } from "react";
import { Copy, KeyRound, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

type Props = {
  employeeId: string;
  employeeLabel?: string;
  /** compact = icon+text for detail header; full = settings list row */
  variant?: "compact" | "full";
};

export function EmployeeResetPasswordButton({
  employeeId,
  employeeLabel,
  variant = "compact",
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    email: string;
    temporaryPassword: string;
    name: string;
    empCode: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleReset() {
    const who = employeeLabel || "this employee";
    if (
      !confirm(
        `Reset login password for ${who}?\n\nThey will get a new temporary password and must change it on next login.`
      )
    ) {
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await apiFetch(`/api/employees/${employeeId}/reset-password`, {
        method: "POST",
      });
      if (!res.ok) {
        setError(res.error || "Reset failed");
        return;
      }
      const data = res.data as {
        email: string;
        temporaryPassword: string;
        name: string;
        empCode: string;
      };
      setResult({
        email: data.email,
        temporaryPassword: data.temporaryPassword,
        name: data.name,
        empCode: data.empCode,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reset failed");
    } finally {
      setLoading(false);
    }
  }

  async function copyPassword() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.temporaryPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className={variant === "full" ? "space-y-2" : "relative"}>
      <button
        type="button"
        onClick={() => void handleReset()}
        disabled={loading}
        className={
          variant === "full"
            ? "inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            : "flex items-center gap-1.5 text-sm bg-amber-600 text-white rounded-lg px-3 py-2 hover:bg-amber-700 disabled:opacity-60"
        }
        title="Reset login password"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <KeyRound className="w-4 h-4" />
        )}
        {loading ? "Resetting…" : "Reset password"}
      </button>

      {error && (
        <p className="text-xs text-red-600 mt-1 max-w-xs">{error}</p>
      )}

      {result && (
        <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm space-y-1.5 max-w-md">
          <p className="font-semibold text-emerald-900">
            New temporary password (copy now)
          </p>
          <p className="text-xs text-emerald-800">
            {result.name} · {result.empCode} · {result.email}
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 font-mono text-sm bg-white border border-emerald-200 rounded-lg px-2 py-1.5 text-slate-900">
              {result.temporaryPassword}
            </code>
            <button
              type="button"
              onClick={() => void copyPassword()}
              className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-lg border border-emerald-300 bg-white text-emerald-900"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="text-[11px] text-emerald-700">
            Share once. It will not be shown again after you leave this page.
          </p>
        </div>
      )}
    </div>
  );
}
