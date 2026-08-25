import { getLeaveBalancesForTypes, isLongLeaveType } from "@/lib/hr-rules";

type LeaveTypeRow = {
  id: string;
  name: string;
  code: string;
  allowedDays: number;
  isPaid: boolean;
  isActive: boolean;
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export async function LeaveBalanceBoard({
  employeeId,
  leaveTypes,
  year = new Date().getFullYear(),
}: {
  employeeId: string;
  leaveTypes: LeaveTypeRow[];
  year?: number;
}) {
  const active = leaveTypes.filter((t) => t.isActive);
  const balMap = await getLeaveBalancesForTypes({
    employeeId,
    leaveTypes: active.map((t) => ({
      id: t.id,
      allowedDays: t.allowedDays,
      isPaid: t.isPaid,
    })),
    year,
  });
  const balances = active.map((t) => {
    const bal = balMap.get(t.id)!;
    return { type: t, ...bal };
  });

  if (balances.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-700 mb-1">My balances</h3>
        <p className="text-sm text-slate-500">
          No leave types configured yet. Contact HR.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-slate-800">My balances</h3>
        <p className="text-xs text-slate-500">
          Year pool · this month usage · pending requests also reserve days ·{" "}
          {year}
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {balances.map((b) => {
          const longType = isLongLeaveType(b.type.name, b.allowed);
          const pctLeft =
            b.allowed > 0
              ? Math.min(100, Math.round((b.remaining / b.allowed) * 100))
              : 0;
          return (
            <div
              key={b.type.id}
              className={`rounded-xl p-4 space-y-3 border ${
                longType
                  ? "bg-amber-50/80 border-amber-200"
                  : "bg-white border-slate-200"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {b.type.name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {MONTHS[b.month - 1]} · used this month{" "}
                    <strong>{b.usedThisMonth}</strong>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      b.isPaid
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {b.isPaid ? "Paid" : "Unpaid"}
                  </span>
                  {longType && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                      Long leave
                    </span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1 sm:gap-2 text-center">
                <div className="rounded-lg bg-white/80 border border-slate-100 py-2 px-1">
                  <p className="text-base font-bold text-slate-800">
                    {b.allowed}
                  </p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                    / year
                  </p>
                </div>
                <div className="rounded-lg bg-amber-100/80 py-2 px-1">
                  <p className="text-base font-bold text-amber-900">{b.used}</p>
                  <p className="text-[10px] uppercase tracking-wide text-amber-800/80 font-semibold">
                    Used
                  </p>
                </div>
                <div className="rounded-lg bg-emerald-100/80 py-2 px-1">
                  <p className="text-base font-bold text-emerald-900">
                    {b.remaining}
                  </p>
                  <p className="text-[10px] uppercase tracking-wide text-emerald-800/80 font-semibold">
                    Left
                  </p>
                </div>
              </div>
              {b.usedPending > 0 && (
                <p className="text-[11px] text-amber-800">
                  {b.usedPending} day(s) pending (reserved)
                </p>
              )}
              <div className="h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    longType ? "bg-amber-500" : "bg-[var(--brand-primary)]"
                  }`}
                  style={{ width: `${pctLeft}%` }}
                  title={`${pctLeft}% of year pool left`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
