"use client";

import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { PayslipTemplateSettings } from "@/components/payroll/PayslipTemplateSettings";

type SettingsPayload = {
  schedule: {
    startTime: string;
    endTime: string;
    breakMinutes: number;
    workingDays: number[];
    isNightShift: boolean;
  };
  overtime: {
    method: string;
    fixedHourlyRate: number;
    salaryMultiplier: number;
    minOtMinutes: number;
    roundingMinutes: number;
    requiresApproval: boolean;
    autoApproveUnderMinutes: number;
  };
  tax: {
    taxYear: number;
    method: string;
    taxFreeThreshold: number;
  };
};

const defaultForm: SettingsPayload = {
  schedule: {
    startTime: "09:30",
    endTime: "17:00",
    breakMinutes: 50,
    workingDays: [1, 2, 3, 4, 5],
    isNightShift: false,
  },
  overtime: {
    method: "FIXED_HOURLY",
    fixedHourlyRate: 300,
    salaryMultiplier: 1.5,
    minOtMinutes: 15,
    roundingMinutes: 1,
    requiresApproval: true,
    autoApproveUnderMinutes: 0,
  },
  tax: {
    taxYear: new Date().getFullYear(),
    method: "PROGRESSIVE",
    taxFreeThreshold: 0,
  },
};

export function PayrollSettingsPanel() {
  const [form, setForm] = useState<SettingsPayload>(defaultForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/payroll/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.schedule) {
          setForm({
            schedule: {
              startTime: d.schedule.startTime,
              endTime: d.schedule.endTime,
              breakMinutes: d.schedule.breakMinutes,
              workingDays: d.schedule.workingDays,
              isNightShift: d.schedule.isNightShift,
            },
            overtime: {
              method: d.overtime.method,
              fixedHourlyRate: d.overtime.fixedHourlyRate,
              salaryMultiplier: d.overtime.salaryMultiplier,
              minOtMinutes: d.overtime.minOtMinutes,
              roundingMinutes: d.overtime.roundingMinutes,
              requiresApproval: d.overtime.requiresApproval,
              autoApproveUnderMinutes: d.overtime.autoApproveUnderMinutes,
            },
            tax: {
              taxYear: d.tax.taxYear,
              method: d.tax.method,
              taxFreeThreshold: d.tax.taxFreeThreshold,
            },
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/payroll/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Save failed");
      setMsg({ ok: true, text: "Payroll settings saved." });
    } catch (e: unknown) {
      setMsg({
        ok: false,
        text: e instanceof Error ? e.message : "Save failed",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-48 animate-pulse bg-slate-100 rounded-xl" />;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Payroll Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Work schedule, overtime rates, and tax rules for live earnings & final
          payroll
        </p>
      </div>

      {msg && (
        <div
          className={`text-sm rounded-xl px-4 py-2 border ${
            msg.ok
              ? "bg-emerald-50 text-emerald-800 border-emerald-100"
              : "bg-red-50 text-red-700 border-red-100"
          }`}
        >
          {msg.text}
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <h2 className="font-semibold text-slate-800">Work schedule</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <label className="text-xs text-slate-600">
            Start time
            <input
              type="time"
              className="form-input mt-1 text-sm w-full"
              value={form.schedule.startTime}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  schedule: { ...f.schedule, startTime: e.target.value },
                }))
              }
            />
          </label>
          <label className="text-xs text-slate-600">
            End time
            <input
              type="time"
              className="form-input mt-1 text-sm w-full"
              value={form.schedule.endTime}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  schedule: { ...f.schedule, endTime: e.target.value },
                }))
              }
            />
          </label>
          <label className="text-xs text-slate-600">
            Break (minutes)
            <input
              type="number"
              min={0}
              className="form-input mt-1 text-sm w-full"
              value={form.schedule.breakMinutes}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  schedule: {
                    ...f.schedule,
                    breakMinutes: Number(e.target.value),
                  },
                }))
              }
            />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.schedule.isNightShift}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                schedule: { ...f.schedule, isNightShift: e.target.checked },
              }))
            }
          />
          Night shift (end time crosses midnight)
        </label>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <h2 className="font-semibold text-slate-800">Overtime</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-slate-600 col-span-2 sm:col-span-1">
            Method
            <select
              className="form-input mt-1 text-sm w-full"
              value={form.overtime.method}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  overtime: { ...f.overtime, method: e.target.value },
                }))
              }
            >
              <option value="FIXED_HOURLY">Fixed hourly (Rs/hour)</option>
              <option value="SALARY_BASED">Salary-based hourly</option>
              <option value="MULTIPLIER">Salary multiplier (e.g. 1.5x)</option>
            </select>
          </label>
          <label className="text-xs text-slate-600">
            Fixed rate (Rs/hr)
            <input
              type="number"
              min={0}
              className="form-input mt-1 text-sm w-full"
              value={form.overtime.fixedHourlyRate}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  overtime: {
                    ...f.overtime,
                    fixedHourlyRate: Number(e.target.value),
                  },
                }))
              }
            />
          </label>
          <label className="text-xs text-slate-600">
            Min OT minutes
            <input
              type="number"
              min={0}
              className="form-input mt-1 text-sm w-full"
              value={form.overtime.minOtMinutes}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  overtime: {
                    ...f.overtime,
                    minOtMinutes: Number(e.target.value),
                  },
                }))
              }
            />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.overtime.requiresApproval}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                overtime: {
                  ...f.overtime,
                  requiresApproval: e.target.checked,
                },
              }))
            }
          />
          Require HR approval before OT is payable
        </label>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <h2 className="font-semibold text-slate-800">Tax</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-slate-600">
            Tax year
            <input
              type="number"
              className="form-input mt-1 text-sm w-full"
              value={form.tax.taxYear}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  tax: { ...f.tax, taxYear: Number(e.target.value) },
                }))
              }
            />
          </label>
          <label className="text-xs text-slate-600">
            Tax-free threshold (monthly)
            <input
              type="number"
              min={0}
              className="form-input mt-1 text-sm w-full"
              value={form.tax.taxFreeThreshold}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  tax: {
                    ...f.tax,
                    taxFreeThreshold: Number(e.target.value),
                  },
                }))
              }
            />
          </label>
        </div>
        <p className="text-xs text-slate-400">
          Progressive PK slabs used by default. Advanced bracket editor coming
          soon.
        </p>
      </section>

      <button
        type="button"
        onClick={() => void save()}
        disabled={saving}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-sm font-semibold disabled:opacity-50"
      >
        {saving ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Save className="w-4 h-4" />
        )}
        Save settings
      </button>

      <PayslipTemplateSettings />
    </div>
  );
}
