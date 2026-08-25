"use client";

import { useState } from "react";
import { Play, X, Crown, Briefcase, User } from "lucide-react";

const PERSONAS = [
  {
    key: "super_admin",
    label: "Super Admin",
    desc: "Full platform access",
    icon: Crown,
    color: "bg-violet-500",
  },
  {
    key: "hr_manager",
    label: "HR Manager",
    desc: "HR operations view",
    icon: Briefcase,
    color: "bg-blue-500",
  },
  {
    key: "employee",
    label: "Employee",
    desc: "Self-service portal",
    icon: User,
    color: "bg-slate-600",
  },
];

export default function DemoModal() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);

  const launch = async (persona: string) => {
    setLoading(persona);
    try {
      await fetch("/api/demo/signin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ persona }),
      });
      window.location.href = "/dashboard";
    } catch {
      alert("Demo launch failed");
      setLoading(null);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 max-w-[calc(100vw-2rem)]">
      {/* Expanded panel */}
      {open && (
        <div className="mb-3 w-[min(18rem,calc(100vw-2rem))] bg-white rounded-2xl shadow-2xl shadow-slate-900/20 border border-slate-200 overflow-hidden animate-in">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Try Live Demo
              </p>
              <p className="text-xs text-slate-500">
                Choose a role to explore
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 transition-colors"
              aria-label="Close demo panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 space-y-2">
            {PERSONAS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => launch(p.key)}
                disabled={loading !== null}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors text-left disabled:opacity-50"
              >
                <div
                  className={`w-9 h-9 ${p.color} rounded-lg flex items-center justify-center shrink-0`}
                >
                  <p.icon className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    {p.label}
                  </p>
                  <p className="text-xs text-slate-500">{p.desc}</p>
                </div>
                {loading === p.key && (
                  <svg
                    className="w-4 h-4 animate-spin text-slate-400"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* FAB toggle */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center shadow-lg transition-all ${
          open
            ? "bg-slate-900 text-white shadow-slate-900/30"
            : "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-blue-600/30 hover:shadow-xl hover:shadow-blue-600/40"
        }`}
        aria-label={open ? "Close demo launcher" : "Launch live demo"}
      >
        {open ? (
          <X className="w-5 h-5" />
        ) : (
          <Play className="w-5 h-5 ml-0.5" />
        )}
      </button>
    </div>
  );
}
