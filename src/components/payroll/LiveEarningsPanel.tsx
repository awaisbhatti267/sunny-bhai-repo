"use client";

import { useEffect, useState, useCallback } from "react";
import { RefreshCw, TrendingUp, Clock, AlertCircle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { LiveEarningsResult } from "@/lib/payroll-engine/types";

const EARNINGS_CACHE_KEY = "emphcm.live-earnings.v1";

function readCachedEarnings(): LiveEarningsResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(EARNINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      month?: number;
      year?: number;
      earnings?: LiveEarningsResult;
    };
    const now = new Date();
    if (
      parsed.month !== now.getMonth() + 1 ||
      parsed.year !== now.getFullYear() ||
      !parsed.earnings
    ) {
      return null;
    }
    return parsed.earnings;
  } catch {
    return null;
  }
}

function writeCachedEarnings(earnings: LiveEarningsResult) {
  try {
    sessionStorage.setItem(
      EARNINGS_CACHE_KEY,
      JSON.stringify({
        month: earnings.month,
        year: earnings.year,
        earnings,
      })
    );
  } catch {
    /* ignore quota */
  }
}

function EarningsSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading earnings">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[var(--brand-primary)]" />
            My Earnings
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">Live estimate — loading…</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}

export function LiveEarningsPanel() {
  const [data, setData] = useState<LiveEarningsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/earnings/live", { cache: "no-store" });
      if (res.status === 401) {
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load");
      setData(json.earnings);
      writeCachedEarnings(json.earnings);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = readCachedEarnings();
    if (cached) {
      setData(cached);
      setLoading(false);
    }
    void load(Boolean(cached));
    const t = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void load(true);
    }, 90_000);
    return () => window.clearInterval(t);
  }, [load]);

  if (loading && !data) {
    return <EarningsSkeleton />;
  }

  if (error && !data) {
    return (
      <div className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!data) return <EarningsSkeleton />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[var(--brand-primary)]" />
            My Earnings
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {data.periodLabel} · Live estimate — refresh to update
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load(false)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {data.payrollProcessed && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm text-emerald-800">
          Payroll processed for this month. Final net pay:{" "}
          <strong>{formatCurrency(data.finalNetPay ?? 0)}</strong>
        </div>
      )}

      {data.flags.map((f) => (
        <div
          key={f}
          className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          {f}
        </div>
      ))}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500 uppercase tracking-wide">
            Monthly salary
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {formatCurrency(data.monthlySalary)}
          </p>
          <p className="text-xs text-slate-400 mt-2">
            Schedule {data.schedule.startTime} – {data.schedule.endTime} · Break{" "}
            {data.schedule.breakMinutes}m
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Today&apos;s work
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {data.todayWorkedLabel}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Expected {data.todayExpectedLabel}
          </p>
          {data.todayCheckIn && (
            <p className="text-xs text-slate-400 mt-2">
              Check-in:{" "}
              {new Date(data.todayCheckIn).toLocaleTimeString("en-PK", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          )}
        </div>

        <div className="bg-gradient-to-br from-[var(--brand-primary)] to-blue-700 text-white rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wide opacity-90">
            Estimated net pay
          </p>
          <p className="text-3xl font-bold mt-1">
            {formatCurrency(data.estimatedNet)}
          </p>
          <p className="text-xs opacity-80 mt-2">Not final until payroll run</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Today earned", value: data.todayBasicEarned },
          { label: "Today OT", value: data.todayOtEarned },
          { label: "Month basic (MTD)", value: data.mtdBasicEarned },
          { label: "Month OT (approved)", value: data.mtdOtEarned },
          { label: "Allowances", value: data.mtdAllowances },
          { label: "Est. deductions", value: data.mtdDeductions },
          { label: "Est. tax", value: data.estimatedTax },
          { label: "Est. gross", value: data.estimatedGross },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-white border border-slate-200 rounded-xl p-4"
          >
            <p className="text-[11px] text-slate-500">{item.label}</p>
            <p className="text-lg font-semibold text-slate-800 mt-0.5">
              {formatCurrency(item.value)}
            </p>
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-400 text-center">
        Calculated from server check-in/check-out · Minute rate based on payable
        working days this month
      </p>
    </div>
  );
}
