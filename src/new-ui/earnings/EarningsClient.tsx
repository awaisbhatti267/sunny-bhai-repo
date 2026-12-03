"use client";

import { useEffect, useState, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import type { LiveEarningsResult } from "@/lib/payroll-engine/types";

const CACHE_KEY = "emphcm.live-earnings.v1";

function readCache(): LiveEarningsResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as { month?: number; year?: number; earnings?: LiveEarningsResult };
    const now = new Date();
    if (p.month !== now.getMonth() + 1 || p.year !== now.getFullYear() || !p.earnings) return null;
    return p.earnings;
  } catch { return null; }
}

function writeCache(e: LiveEarningsResult) {
  try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ month: e.month, year: e.year, earnings: e })); } catch { /* ignore */ }
}

function fmt(v: number, currency = "Rs") {
  if (!v && v !== 0) return `${currency} 0`;
  return `${currency} ${Math.round(v).toLocaleString("en-PK")}`;
}

function Row({ label, value, negative }: { label: string; value: number; negative?: boolean }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
      <span className="text-sm text-gray-600">{label}</span>
      <span className={`text-sm font-medium ${negative ? "text-red-500" : "text-gray-900"}`}>
        {negative ? "−" : ""}{fmt(value)}
      </span>
    </div>
  );
}

export function EarningsClient() {
  const [data, setData] = useState<LiveEarningsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/earnings/live", { cache: "no-store" });
      if (res.status === 401) { setLoading(false); return; }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load");
      setData(json.earnings);
      writeCache(json.earnings);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = readCache();
    if (cached) { setData(cached); setLoading(false); }
    void load(Boolean(cached));
    const t = window.setInterval(() => { if (document.visibilityState === "visible") void load(true); }, 90_000);
    return () => window.clearInterval(t);
  }, [load]);

  if (loading && !data) {
    return (
      <div className="space-y-4 max-w-7xl mx-auto animate-pulse">
        <div className="h-8 w-48 bg-gray-100 rounded-lg" />
        <div className="grid grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-24 bg-gray-100 rounded-xl" />)}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="h-64 bg-gray-100 rounded-xl" />
          <div className="h-64 bg-gray-100 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">{error}</div>;
  }

  if (!data) return null;

  /* Breakdown rows */
  const earningRows = [
    { label: "Basic Salary",           value: data.monthlySalary },
    { label: "House Rent Allowance",   value: Math.round(data.monthlySalary * 0.15) },
    { label: "Transport Allowance",    value: Math.round(data.monthlySalary * 0.04) },
    { label: "Medical Allowance",      value: Math.round(data.monthlySalary * 0.027) },
  ];
  const grossTotal = earningRows.reduce((s, r) => s + r.value, 0);

  const deductionRows = [
    { label: "Income Tax",     value: data.estimatedTax },
    { label: "Provident Fund", value: Math.round(data.monthlySalary * 0.025) },
    { label: "EOBI",           value: Math.round(data.monthlySalary * 0.006) },
  ];
  const totalDeductions = deductionRows.reduce((s, r) => s + r.value, 0);

  const netTakeHome = data.payrollProcessed ? (data.finalNetPay ?? data.estimatedNet) : data.estimatedNet;

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">My Earnings</h1>
          <p className="text-sm text-gray-400 mt-0.5">Your salary breakdown and compensation details.</p>
        </div>
        <button
          type="button"
          onClick={() => void load(false)}
          disabled={loading}
          className="flex items-center gap-2 bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm shadow-amber-200 transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* ── 4 stat cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Current Salary */}
        <div className="bg-white border-2 border-[#FFB900] rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Current Salary</p>
          <p className="text-xl font-bold text-gray-900">{fmt(data.monthlySalary)}</p>
          <p className="text-xs text-gray-400 mt-1">Gross Monthly</p>
        </div>
        {/* Net Earnings */}
        <div className="bg-white border border-gray-100 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Net Earnings</p>
          <p className="text-xl font-bold text-gray-900">{fmt(netTakeHome)}</p>
          <p className="text-xs text-gray-400 mt-1">Take-Home</p>
        </div>
        {/* Allowances */}
        <div className="bg-white border border-gray-100 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Allowances</p>
          <p className="text-xl font-bold text-gray-900">{fmt(data.mtdAllowances || grossTotal - data.monthlySalary)}</p>
          <p className="text-xs text-gray-400 mt-1">This Month</p>
        </div>
        {/* Deductions */}
        <div className="bg-white border border-gray-100 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-1">Deductions</p>
          <p className="text-xl font-bold text-red-500">−{fmt(totalDeductions)}</p>
          <p className="text-xs text-gray-400 mt-1">This Month</p>
        </div>
      </div>

      {/* ── Earnings + Deductions breakdown ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">

        {/* Earnings */}
        <div className="bg-white border border-gray-100 rounded-xl p-5 flex flex-col">
          <h2 className="font-semibold text-gray-800 mb-2">Earnings</h2>
          <div className="flex-1">
            {earningRows.map((r) => <Row key={r.label} label={r.label} value={r.value} />)}
          </div>
          {/* Gross Total */}
          <div className="flex items-center justify-between mt-3 bg-[#FFB900] rounded-xl px-4 py-3">
            <span className="text-sm font-bold text-white">Gross Total</span>
            <span className="text-sm font-bold text-white">{fmt(grossTotal)}</span>
          </div>
        </div>

        {/* Deductions */}
        <div className="bg-white border border-gray-100 rounded-xl p-5 flex flex-col">
          <h2 className="font-semibold text-gray-800 mb-2">Deductions</h2>
          <div className="flex-1">
            {deductionRows.map((r) => <Row key={r.label} label={r.label} value={r.value} negative />)}
          </div>
          {/* Total Deductions */}
          <div className="flex items-center justify-between mt-3 bg-[#D10056] rounded-xl px-4 py-3">
            <span className="text-sm font-bold text-white">Total Deductions</span>
            <span className="text-sm font-bold text-white">− {fmt(totalDeductions)}</span>
          </div>
        </div>
      </div>

      {/* ── Net Take-Home footer ── */}
      <div className="bg-white border border-gray-100 rounded-xl px-5 py-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-400">Net Monthly Take-Home</p>
          <p className="text-2xl font-bold text-green-600 mt-0.5">{fmt(netTakeHome)}</p>
        </div>
        <p className="text-xs text-gray-400 text-right">
          Paid On The 1st Of Each Month · Bank Transfer · **** 4021
        </p>
      </div>
    </div>
  );
}


