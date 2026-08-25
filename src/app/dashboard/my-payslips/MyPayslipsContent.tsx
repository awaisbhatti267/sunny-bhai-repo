import { db } from "@/lib/db";
import { formatCurrency, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { Eye, Wallet } from "lucide-react";
import { getMyEmployeeId, requirePageTenant } from "@/lib/tenant";
import { PayslipRequestForm } from "@/components/payroll/PayslipRequestForm";
import { PayslipRequestList } from "@/components/payroll/PayslipRequestList";
import { getRecentPayslipsForEmployee } from "@/lib/payslip-access";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export async function MyPayslipsContent() {
  const tenant = await requirePageTenant();
  const myId = await getMyEmployeeId();

  if (!myId) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        No employee profile is linked to your account. Contact HR.
      </div>
    );
  }

  const [slips, requests] = await Promise.all([
    db.payrollRecord.findMany({
      where: {
        employeeId: myId,
        employee: { user: { companyId: tenant.companyId } },
        status: { in: ["PROCESSED", "PAID"] },
      },
      orderBy: [{ year: "desc" }, { month: "desc" }],
      take: 36,
      select: {
        id: true,
        month: true,
        year: true,
        basicSalary: true,
        allowances: true,
        overtime: true,
        deductions: true,
        tax: true,
        netPay: true,
        status: true,
      },
    }),
    db.payslipRequest.findMany({
      where: { employeeId: myId, companyId: tenant.companyId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const latest = slips[0] ?? null;
  const latestGross = latest
    ? latest.basicSalary + latest.allowances + latest.overtime
    : 0;

  const requestRows = await Promise.all(
    requests.map(async (r) => {
      const approvedSlips =
        r.status === "APPROVED"
          ? await getRecentPayslipsForEmployee(
              myId,
              tenant.companyId,
              r.monthCount
            )
          : [];
      return {
        id: r.id,
        monthCount: r.monthCount,
        reasonType: r.reasonType,
        reasonText: r.reasonText,
        status: r.status,
        reviewNote: r.reviewNote,
        createdAt: r.createdAt.toISOString(),
        employeeId: r.employeeId,
        approvedSlips: approvedSlips.map((s) => ({
          id: s.id,
          month: s.month,
          year: s.year,
        })),
      };
    })
  );

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2.5 text-xl font-bold text-slate-800">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100 bg-gradient-to-b from-sky-50 to-white text-sky-700 shadow-[0_1px_2px_rgba(14,165,233,0.12),inset_0_1px_0_rgba(255,255,255,0.9)]">
              <Wallet className="h-[18px] w-[18px]" />
            </span>
            My Payslips
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
            Online list is view-only. After HR approves your request, View +
            Download appear on that request for 1–3 months.
          </p>
        </div>
      </div>

      {/* ESS best practice: Net pay first */}
      {latest && (
        <div className="overflow-hidden rounded-2xl border border-sky-100/80 bg-gradient-to-br from-sky-50 via-white to-white shadow-[0_8px_24px_-14px_rgba(14,165,233,0.35),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="grid grid-cols-1 gap-0 sm:grid-cols-3">
            <div className="border-b border-sky-100/70 p-5 sm:border-b-0 sm:border-r sm:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-700/80">
                Latest take-home
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                {formatCurrency(latest.netPay)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {MONTHS[latest.month - 1]} {latest.year}
              </p>
            </div>
            <div className="border-b border-sky-100/70 p-5 sm:border-b-0 sm:border-r sm:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Gross pay
              </p>
              <p className="mt-2 text-xl font-bold text-slate-800">
                {formatCurrency(latestGross)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Basic + allowances + OT
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 p-5 sm:p-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Status
                </p>
                <span
                  className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${getStatusColor(latest.status)}`}
                >
                  {latest.status}
                </span>
              </div>
              <Link
                href={`/dashboard/my-payslips/${latest.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--brand-on-primary)]"
              >
                <Eye className="h-3.5 w-3.5" />
                View slip
              </Link>
            </div>
          </div>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-sky-100/70 bg-gradient-to-b from-white to-sky-50/20 shadow-[0_6px_18px_-12px_rgba(14,165,233,0.22),inset_0_1px_0_rgba(255,255,255,0.95)]">
        <div className="border-b border-slate-100/90 px-5 py-4 sm:px-6">
          <h2 className="text-sm font-semibold text-slate-800">
            View payslips (no download)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Tap a period to open the full slip summary
          </p>
        </div>

        {slips.length === 0 ? (
          <p className="px-5 py-14 text-center text-sm text-slate-500">
            No payslips yet. They appear here after HR runs payroll.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3 xl:grid-cols-4">
            {slips.map((s) => {
              const gross = s.basicSalary + s.allowances + s.overtime;
              return (
                <Link
                  key={s.id}
                  href={`/dashboard/my-payslips/${s.id}`}
                  className="group flex min-h-[132px] flex-col justify-between rounded-2xl border border-sky-100/80 bg-gradient-to-b from-white to-sky-50/40 p-4 shadow-[0_4px_14px_-8px_rgba(14,165,233,0.28),inset_0_1px_0_rgba(255,255,255,0.95)] transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-[0_10px_22px_-12px_rgba(14,165,233,0.4)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {MONTHS[s.month - 1]} {s.year}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Gross {formatCurrency(gross)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${getStatusColor(s.status)}`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                        Net pay
                      </p>
                      <p className="text-lg font-bold text-slate-900">
                        {formatCurrency(s.netPay)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 opacity-80 group-hover:opacity-100">
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <PayslipRequestForm />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_4px_14px_-10px_rgba(15,23,42,0.12)]">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h2 className="text-sm font-semibold text-slate-800">
            My slip requests
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Official copies after HR approval
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <PayslipRequestList
            canReview={false}
            myEmployeeId={myId}
            rows={requestRows}
          />
        </div>
      </section>
    </div>
  );
}
