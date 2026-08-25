"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

type ClearanceItem = {
  id: string;
  label: string;
  done: boolean;
  owner?: string;
};

const FALLBACK_ITEMS: ClearanceItem[] = [
  { id: "it", label: "IT assets returned", done: false, owner: "IT" },
  { id: "finance", label: "Finance clearance", done: false, owner: "Finance" },
  { id: "hr", label: "HR documents signed", done: false, owner: "HR" },
  { id: "access", label: "System access revoked", done: false, owner: "IT" },
];

function parseItems(json: string | null | undefined): ClearanceItem[] {
  if (!json) return FALLBACK_ITEMS.map((i) => ({ ...i }));
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    /* ignore */
  }
  return FALLBACK_ITEMS.map((i) => ({ ...i }));
}

export function ClearanceChecklist({
  exitId,
  clearanceJson,
}: {
  exitId: string;
  clearanceJson: string | null;
}) {
  const router = useRouter();
  const [items, setItems] = useState<ClearanceItem[]>(() =>
    parseItems(clearanceJson)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const toggle = async (id: string) => {
    const next = items.map((i) =>
      i.id === id ? { ...i, done: !i.done } : i
    );
    setItems(next);
    setLoading(true);
    setError("");
    setMsg("");
    const res = await apiFetch(`/api/separation/${exitId}`, {
      method: "PATCH",
      body: JSON.stringify({ clearanceJson: JSON.stringify(next) }),
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to save");
      setItems(parseItems(clearanceJson));
      return;
    }
    setMsg("Checklist saved");
    router.refresh();
  };

  const doneCount = items.filter((i) => i.done).length;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-800 flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-slate-500" /> Clearance Checklist
        </h3>
        <span className="text-xs text-slate-500">
          {doneCount}/{items.length} complete
          {loading && <Loader2 className="inline w-3 h-3 ml-1 animate-spin" />}
        </span>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      {msg && <p className="text-xs text-green-600">{msg}</p>}
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id}>
            <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => toggle(item.id)}
                disabled={loading}
                className="w-4 h-4 rounded border-slate-300 text-blue-600"
              />
              <div className="flex-1">
                <p
                  className={`text-sm font-medium ${
                    item.done ? "text-slate-400 line-through" : "text-slate-800"
                  }`}
                >
                  {item.label}
                </p>
                {item.owner && (
                  <p className="text-xs text-slate-500">{item.owner}</p>
                )}
              </div>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
