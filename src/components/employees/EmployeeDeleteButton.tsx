"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

export default function EmployeeDeleteButton({ employeeId }: { employeeId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!confirm("Mark this employee as INACTIVE?\n\nThey will move to the bottom of the list (visible only to HR / Admin). Login will be disabled.")) return;
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch(`/api/employees/${employeeId}`, { method: "DELETE" });
      setLoading(false);
      if (!res.ok) {
        setError(res.error || "Delete failed");
        return;
      }
      // Redirect back to employees list
      router.push("/dashboard/employees");
    } catch (err) {
      setLoading(false);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="flex items-center gap-2">
      {error && <div className="text-xs text-red-600">{error}</div>}
      <button
        type="button"
        onClick={handleDelete}
        disabled={loading}
        className="flex items-center gap-1.5 text-sm bg-red-600 text-white rounded-lg px-3 py-2 hover:bg-red-700 disabled:opacity-60"
        title="Delete employee"
      >
        <Trash2 className="w-4 h-4" /> {loading ? "Deactivating…" : "Deactivate"}
      </button>
    </div>
  );
}
