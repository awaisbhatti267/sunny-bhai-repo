"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play, CheckCircle } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

type Enrollment = {
  id: string;
  status: string;
  score: number | null;
  certificate: string | null;
};

export function EnrollmentActions({ enrollment }: { enrollment: Enrollment }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [score, setScore] = useState(enrollment.score?.toString() ?? "");
  const [certificate, setCertificate] = useState(enrollment.certificate ?? "");
  const [showComplete, setShowComplete] = useState(false);

  const patch = async (payload: Record<string, unknown>) => {
    setLoading(true);
    setError("");
    const res = await apiFetch(`/api/training/enrollments/${enrollment.id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Update failed");
      return;
    }
    setShowComplete(false);
    router.refresh();
  };

  if (enrollment.status === "COMPLETED") {
    return (
      <span className="text-xs text-green-700 font-medium">Done</span>
    );
  }

  return (
    <div className="space-y-2 min-w-[180px]">
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-1.5">
        {enrollment.status !== "IN_PROGRESS" && (
          <button
            type="button"
            disabled={loading}
            onClick={() => patch({ status: "IN_PROGRESS" })}
            className="inline-flex items-center gap-1 text-xs bg-blue-600 text-white px-2.5 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
            Start
          </button>
        )}
        <button
          type="button"
          disabled={loading}
          onClick={() => setShowComplete((v) => !v)}
          className="inline-flex items-center gap-1 text-xs bg-green-600 text-white px-2.5 py-1.5 rounded-lg hover:bg-green-700 disabled:opacity-50"
        >
          <CheckCircle className="w-3 h-3" /> Complete
        </button>
      </div>
      {showComplete && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
          <input
            type="number"
            min="0"
            max="100"
            value={score}
            onChange={(e) => setScore(e.target.value)}
            placeholder="Score %"
            className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="url"
            value={certificate}
            onChange={(e) => setCertificate(e.target.value)}
            placeholder="Certificate URL (optional)"
            className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              patch({
                status: "COMPLETED",
                score: score === "" ? null : Number(score),
                certificate: certificate || null,
              })
            }
            className="w-full text-xs bg-green-600 text-white py-1.5 rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? "Saving…" : "Save & Complete"}
          </button>
        </div>
      )}
    </div>
  );
}
