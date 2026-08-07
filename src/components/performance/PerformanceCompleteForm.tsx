"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

type Review = {
  id: string;
  kpiScore: number | null;
  behaviorScore: number | null;
  strengths: string | null;
  improvements: string | null;
  goals: string | null;
  status: string;
};

export function PerformanceCompleteForm({ review }: { review: Review }) {
  const router = useRouter();
  const [form, setForm] = useState({
    kpiScore: review.kpiScore?.toString() ?? "",
    behaviorScore: review.behaviorScore?.toString() ?? "",
    strengths: review.strengths ?? "",
    improvements: review.improvements ?? "",
    goals: review.goals ?? "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof form, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const save = async (complete: boolean) => {
    setLoading(true);
    setError("");
    const res = await apiFetch(`/api/performance/${review.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        kpiScore: form.kpiScore === "" ? null : Number(form.kpiScore),
        behaviorScore:
          form.behaviorScore === "" ? null : Number(form.behaviorScore),
        strengths: form.strengths || null,
        improvements: form.improvements || null,
        goals: form.goals || null,
        status: complete ? "COMPLETED" : "IN_PROGRESS",
      }),
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to update review");
      return;
    }
    router.refresh();
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <h3 className="font-semibold text-slate-800 flex items-center gap-2">
        <CheckCircle className="w-4 h-4 text-blue-600" /> Complete Review
      </h3>
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-2 text-sm">
          {error}
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            KPI Score (1–5)
          </label>
          <input
            type="number"
            min="0"
            max="5"
            step="0.1"
            value={form.kpiScore}
            onChange={(e) => set("kpiScore", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Behavior Score (1–5)
          </label>
          <input
            type="number"
            min="0"
            max="5"
            step="0.1"
            value={form.behaviorScore}
            onChange={(e) => set("behaviorScore", e.target.value)}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">
          Strengths
        </label>
        <textarea
          rows={2}
          value={form.strengths}
          onChange={(e) => set("strengths", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">
          Areas for Improvement
        </label>
        <textarea
          rows={2}
          value={form.improvements}
          onChange={(e) => set("improvements", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">
          Goals
        </label>
        <textarea
          rows={2}
          value={form.goals}
          onChange={(e) => set("goals", e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={loading}
          onClick={() => save(false)}
          className="flex-1 border border-slate-200 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? "Saving…" : "Save Progress"}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => save(true)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 bg-green-600 text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-green-700 disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CheckCircle className="w-4 h-4" />
          )}
          Complete
        </button>
      </div>
    </div>
  );
}
