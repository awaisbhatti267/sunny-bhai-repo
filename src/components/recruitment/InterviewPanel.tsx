"use client";

import { useState } from "react";
import { Calendar } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

type Interview = {
  id: string;
  applicationId: string;
  type: string;
  scheduledAt: string;
  duration: number;
  location: string | null;
  result: string | null;
  feedback: string | null;
};

export function InterviewPanel({
  applicationId,
  candidateName,
  initialInterviews = [],
}: {
  applicationId: string;
  candidateName: string;
  initialInterviews?: Interview[];
}) {
  const [items, setItems] = useState<Interview[]>(initialInterviews);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    type: "HR",
    scheduledAt: "",
    duration: "60",
    location: "",
  });

  const schedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.scheduledAt) {
      setError("Schedule date/time required");
      return;
    }
    setLoading(true);
    setError("");
    const res = await apiFetch<{ interview?: Interview } & Interview>("/api/interviews", {
      method: "POST",
      body: JSON.stringify({
        applicationId,
        type: form.type,
        scheduledAt: form.scheduledAt,
        duration: Number(form.duration),
        location: form.location || null,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed");
      return;
    }
    const created = (res.data as { interview?: Interview })?.interview ?? (res.data as Interview);
    if (created?.id) {
      setItems((prev) => [
        {
          ...created,
          scheduledAt:
            typeof created.scheduledAt === "string"
              ? created.scheduledAt
              : new Date(created.scheduledAt).toISOString(),
        },
        ...prev,
      ]);
    }
    setForm((f) => ({ ...f, scheduledAt: "", location: "" }));
  };

  const setResult = async (id: string, result: string) => {
    setLoading(true);
    setError("");
    const res = await apiFetch(`/api/interviews/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ result }),
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed");
      return;
    }
    setItems((prev) =>
      prev.map((iv) => (iv.id === id ? { ...iv, result } : iv))
    );
  };

  return (
    <div className="border border-slate-100 rounded-xl p-3 mt-2 bg-slate-50/50 space-y-3">
      <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
        <Calendar className="w-3.5 h-3.5 text-blue-600" />
        Interviews — {candidateName}
      </p>

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((iv) => (
            <li
              key={iv.id}
              className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2"
            >
              <div>
                <p className="font-medium text-slate-800">
                  {iv.type} · {new Date(iv.scheduledAt).toLocaleString()}
                </p>
                <p className="text-slate-500">
                  {iv.duration} min{iv.location ? ` · ${iv.location}` : ""}
                  {iv.result ? ` · ${iv.result}` : ""}
                </p>
              </div>
              {!iv.result && (
                <div className="flex gap-1">
                  {["PASS", "FAIL", "HOLD"].map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={loading}
                      onClick={() => setResult(iv.id, r)}
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 font-medium disabled:opacity-50"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={schedule} className="grid grid-cols-2 gap-2">
        <select
          value={form.type}
          onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
          className="text-xs border border-slate-200 rounded-lg px-2 py-1.5"
        >
          <option value="HR">HR</option>
          <option value="TECHNICAL">TECHNICAL</option>
          <option value="FINAL">FINAL</option>
        </select>
        <input
          type="datetime-local"
          value={form.scheduledAt}
          onChange={(e) =>
            setForm((f) => ({ ...f, scheduledAt: e.target.value }))
          }
          className="text-xs border border-slate-200 rounded-lg px-2 py-1.5"
          required
        />
        <input
          type="number"
          min={15}
          value={form.duration}
          onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
          className="text-xs border border-slate-200 rounded-lg px-2 py-1.5"
          placeholder="Duration (min)"
        />
        <input
          type="text"
          value={form.location}
          onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
          className="text-xs border border-slate-200 rounded-lg px-2 py-1.5"
          placeholder="Location / Meet link"
        />
        <button
          type="submit"
          disabled={loading}
          className="col-span-2 text-xs bg-blue-600 text-white rounded-lg py-1.5 hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Saving..." : "Schedule interview"}
        </button>
      </form>
      {error && <p className="text-[11px] text-red-600">{error}</p>}
    </div>
  );
}
