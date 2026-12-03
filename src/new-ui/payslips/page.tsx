import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { getMyEmployeeId, requirePageTenant } from "@/lib/tenant";
import { PayslipRequestFormClient } from "./RequestForm";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function fmt(v: number) {
  return `Rs ${Math.round(v).toLocaleString("en-PK")}`;
}

function StatusPill({ status }: { status: string }) {
  return (
    <span className="text-xs px-2.5 py-0.5 rounded-full border border-green-500 text-green-600 bg-white">
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

async function PayslipsContent() {
  const tenant = await requirePageTenant();
  const myId   = await getMyEmployeeId();

  if (!myId) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
        No employee profile linked. Contact HR.
      </div>
    );
  }

  const slips = await db.payrollRecord.findMany({
    where: {
      employeeId: myId,
      employee: { user: { companyId: tenant.companyId } },
      status: { in: ["PROCESSED", "PAID"] },
    },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    take: 36,
    select: {
      id: true, month: true, year: true,
      basicSalary: true, allowances: true, overtime: true,
      deductions: true, tax: true, netPay: true, status: true,
    },
  });

  const latest = slips[0] ?? null;
  const latestGross = latest ? latest.basicSalary + latest.allowances + latest.overtime : 0;

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">My Payslips</h1>
        <p className="text-sm text-gray-400 mt-0.5">
          Online list is view-only. Request an officially stamped copy from HR when you need one.
        </p>
      </div>

      {/* ── Latest take-home hero ── */}
      {latest && (
        <div className="bg-[#FFF8E1] rounded-xl p-5 flex items-center gap-8">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#FFB900] uppercase tracking-wide mb-1">Latest Take-Home</p>
            <p className="text-3xl font-bold text-gray-900">{fmt(latest.netPay)}</p>
            <p className="text-xs text-gray-400 mt-1">{MONTHS[latest.month - 1]} {latest.year}</p>
          </div>
          <div className="hidden sm:block border-l border-[#FFB900]/20 pl-8">
            <p className="text-xs text-gray-500 mb-1">Gross Pay</p>
            <p className="text-lg font-bold text-gray-800">{fmt(latestGross)}</p>
          </div>
          <div className="hidden sm:block border-l border-[#FFB900]/20 pl-8">
            <p className="text-xs text-gray-500 mb-1">Status</p>
            <StatusPill status={latest.status} />
          </div>
          <div className="ml-auto">
            <Link
              href={`/dashboard/my-payslips/${latest.id}`}
              className="bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-sm transition-colors whitespace-nowrap"
            >
              View Slip
            </Link>
          </div>
        </div>
      )}

      {/* ── Payslip History ── */}
      {slips.length > 0 && (
        <div className="bg-white border border-gray-100 rounded-xl p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Payslip History</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {slips.map((slip) => {
              const gross = slip.basicSalary + slip.allowances + slip.overtime;
              return (
                <div key={slip.id} className="border border-gray-100 rounded-xl p-4 flex flex-col gap-1">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-semibold text-gray-800">
                      {MONTHS[slip.month - 1]} {slip.year}
                    </p>
                    <StatusPill status={slip.status} />
                  </div>
                  <p className="text-xs text-gray-400">Gross {fmt(gross)}</p>
                  <p className="text-xs text-gray-400 mt-1">Net Pay</p>
                  <div className="flex items-center justify-between mt-0.5">
                    <p className="text-base font-bold text-[#FFB900]">{fmt(slip.netPay)}</p>
                    <Link
                      href={`/dashboard/my-payslips/${slip.id}`}
                      className="text-xs text-gray-500 border border-gray-200 rounded-lg px-3 py-1 hover:bg-gray-50 transition-colors"
                    >
                      View
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Request Official Salary Slips ── */}
      <div className="bg-white border border-gray-100 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-1">Request Official Salary Slips</h2>
        <p className="text-sm text-gray-400 mb-5">HR issues stamped and signed copies for banks, visas and loan applications.</p>
        <PayslipRequestFormClient />
      </div>
    </div>
  );
}

export default function NewPayslipsPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <PayslipsContent />
    </Suspense>
  );
}
