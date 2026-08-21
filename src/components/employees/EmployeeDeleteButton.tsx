"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, UserCheck } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

/** Soft-deactivate (HR) — hide when already inactive. */
export function EmployeeDeactivateButton({
  employeeId,
  hidden,
}: {
  employeeId: string;
  hidden?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (hidden) return null;

  async function handle() {
    if (
      !confirm(
        "Mark this employee as INACTIVE?\n\nThey move to the bottom of the list (HR/Admin only). Login will be disabled."
      )
    ) {
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch(`/api/employees/${employeeId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setError(res.error || "Deactivate failed");
        return;
      }
      router.push("/dashboard/employees");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Deactivate failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {error && <p className="text-xs text-red-600 max-w-[200px]">{error}</p>}
      <button
        type="button"
        onClick={() => void handle()}
        disabled={loading}
        className="flex items-center gap-1.5 text-sm bg-amber-600 text-white rounded-lg px-3 py-2 hover:bg-amber-700 disabled:opacity-60"
        title="Deactivate employee"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Trash2 className="w-4 h-4" />
        )}
        {loading ? "Deactivating…" : "Deactivate"}
      </button>
    </div>
  );
}

/** Re-activate inactive / terminated (HR / Admin). */
export function EmployeeActivateButton({
  employeeId,
  employeeLabel,
}: {
  employeeId: string;
  employeeLabel?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handle() {
    const who = employeeLabel || "this employee";
    if (!confirm(`Activate ${who} again?\n\nLogin will be enabled and status set to ACTIVE.`)) {
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch(`/api/employees/${employeeId}/activate`, {
        method: "POST",
      });
      if (!res.ok) {
        setError(res.error || "Activate failed");
        return;
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Activate failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {error && <p className="text-xs text-red-600 max-w-[200px]">{error}</p>}
      <button
        type="button"
        onClick={() => void handle()}
        disabled={loading}
        className="flex items-center gap-1.5 text-sm bg-emerald-600 text-white rounded-lg px-3 py-2 hover:bg-emerald-700 disabled:opacity-60"
        title="Activate employee"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <UserCheck className="w-4 h-4" />
        )}
        {loading ? "Activating…" : "Activate"}
      </button>
    </div>
  );
}

/** Permanent hard delete — Super Admin only. */
export function EmployeePermanentDeleteButton({
  employeeId,
  employeeLabel,
}: {
  employeeId: string;
  employeeLabel?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handle() {
    const who = employeeLabel || "this employee";
    if (
      !confirm(
        `PERMANENTLY delete ${who}?\n\nThis cannot be undone. All related records will be removed.`
      )
    ) {
      return;
    }
    if (
      !confirm(
        "Last confirmation: permanent delete. Continue?"
      )
    ) {
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch(
        `/api/employees/${employeeId}/permanent-delete`,
        { method: "POST" }
      );
      if (!res.ok) {
        setError(res.error || "Permanent delete failed");
        return;
      }
      router.push("/dashboard/employees");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Permanent delete failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {error && <p className="text-xs text-red-600 max-w-[220px]">{error}</p>}
      <button
        type="button"
        onClick={() => void handle()}
        disabled={loading}
        className="flex items-center gap-1.5 text-sm bg-red-700 text-white rounded-lg px-3 py-2 hover:bg-red-800 disabled:opacity-60"
        title="Permanently delete employee"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Trash2 className="w-4 h-4" />
        )}
        {loading ? "Deleting…" : "Delete forever"}
      </button>
    </div>
  );
}

/** @deprecated use EmployeeDeactivateButton */
export default function EmployeeDeleteButton({
  employeeId,
}: {
  employeeId: string;
}) {
  return <EmployeeDeactivateButton employeeId={employeeId} />;
}
