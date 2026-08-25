"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Circle } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

type Step = { id: string; label: string; done: boolean };

export function OnboardingChecklist({
  employeeId,
  initialSteps,
  initialProgress,
}: {
  employeeId: string;
  initialSteps: Step[];
  initialProgress: number;
}) {
  const router = useRouter();
  const [steps, setSteps] = useState(initialSteps);
  const [progress, setProgress] = useState(initialProgress);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const toggle = async (stepId: string) => {
    const next = steps.map((s) =>
      s.id === stepId ? { ...s, done: !s.done } : s
    );
    setSteps(next);
    setLoading(true);
    setError("");

    const res = await apiFetch<{
      checklist?: { progressPercent: number; steps: Step[] };
    }>(`/api/onboarding/${employeeId}`, {
      method: "PATCH",
      body: JSON.stringify({ steps: next }),
    });

    setLoading(false);
    if (!res.ok) {
      setSteps(steps);
      setError(res.error || "Failed to update");
      return;
    }

    if (res.data?.checklist) {
      setProgress(res.data.checklist.progressPercent);
      if (res.data.checklist.steps) setSteps(res.data.checklist.steps);
    } else {
      const done = next.filter((s) => s.done).length;
      setProgress(Math.round((done / next.length) * 100));
    }
    router.refresh();
  };

  return (
    <div className="mt-3 space-y-1">
      <div className="flex justify-between text-xs text-slate-500 mb-1.5">
        <span>Onboarding Progress</span>
        <span className="font-semibold text-slate-700">{progress}%</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
        <div
          className={`h-full rounded-full transition-all ${progress === 100 ? "bg-green-500" : "bg-blue-500"}`}
          style={{ width: `${progress}%` }}
        />
      </div>
      {steps.map((step) => (
        <button
          key={step.id}
          type="button"
          disabled={loading}
          onClick={() => toggle(step.id)}
          className="flex items-center gap-2 text-xs w-full text-left hover:bg-slate-50 rounded-lg px-1 py-1 disabled:opacity-50"
        >
          {step.done ? (
            <CheckCircle className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
          ) : (
            <Circle className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />
          )}
          <span
            className={
              step.done ? "text-slate-600 line-through" : "text-slate-500"
            }
          >
            {step.label}
          </span>
        </button>
      ))}
      {error && <p className="text-[11px] text-red-600 mt-1">{error}</p>}
    </div>
  );
}
