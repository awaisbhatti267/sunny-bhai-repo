import { db } from "@/lib/db";
import { formatCurrency, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { getMyEmployeeId, requirePageTenant } from "@/lib/tenant";
import { PayslipRequestForm } from "@/components/payroll/PayslipRequestForm";
import { PayslipRequestList } from "@/components/payroll/PayslipRequestList";
import { getRecentPayslipsForEmployee } from "@/lib/payslip-access";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";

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

export default async function MyPayslipsPage() {
  const tenant = await requirePageTenant();
  const myId = await getMyEmployeeId();

  if (!myId) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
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

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <Wallet className="w-5 h-5 text-[var(--brand-primary)]" />
          My Payslips
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Online list is view-only. After HR approves your request, View +
          Download appear on that request for 1–3 months.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-800">
            View payslips (no download)
          </h2>
        </div>
        {slips.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-12">
            No payslips yet. They appear here after HR runs payroll.
          </p>
        ) : (
          <ResponsiveTable className="border-0 rounded-none">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wide">
                  <th className="px-4 py-3 font-semibold">Period</th>
                  <th className="px-4 py-3 font-semibold">Gross</th>
                  <th className="px-4 py-3 font-semibold">Net</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {slips.map((s) => {
                  const gross = s.basicSalary + s.allowances + s.overtime;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {MONTHS[s.month - 1]} {s.year}
                      </td>
                      <td className="px-4 py-3">{formatCurrency(gross)}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {formatCurrency(s.netPay)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${getStatusColor(s.status)}`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/dashboard/my-payslips/${s.id}`}
                          className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ResponsiveTable>
        )}
      </div>

      <PayslipRequestForm />

      <div>
        <h2 className="text-sm font-semibold text-slate-800 mb-3">
          My slip requests
        </h2>
        <PayslipRequestList
          canReview={false}
          myEmployeeId={myId}
          rows={await Promise.all(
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
          )}
        />
      </div>
    </div>
  );
}
