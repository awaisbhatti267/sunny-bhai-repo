import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getMyEmployeeId, requirePageTenant } from "@/lib/tenant";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function fmt(v: number) {
  return `Rs ${Math.round(v).toLocaleString("en-PK")}`;
}

export default async function NewPayslipDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const myId = await getMyEmployeeId();
  if (!myId) notFound();

  const record = await db.payrollRecord.findFirst({
    where: {
      id,
      employeeId: myId,
      employee: { user: { companyId: tenant.companyId } },
      status: { in: ["PROCESSED", "PAID"] },
    },
    include: {
      employee: {
        include: { department: true, position: true },
      },
    },
  });
  if (!record) notFound();

  const emp     = record.employee;
  const gross   = record.basicSalary + record.allowances + record.overtime;
  const totalDed = record.deductions + record.tax;

  /* Earnings breakdown */
  const hra       = Math.round(record.allowances * 0.6);
  const transport = Math.round(record.allowances * 0.19);
  const medical   = record.allowances - hra - transport;

  /* Deductions breakdown */
  const incomeTax = record.tax;
  const pf        = Math.round(record.basicSalary * 0.025);
  const eobi      = Math.max(0, record.deductions - pf);

  const monthLabel = `${MONTHS[record.month - 1]} ${record.year}`;
  const payDate    = new Date(record.year, record.month, 0);
  const payDateStr = `${payDate.getDate()} ${MONTHS[record.month - 1].slice(0,4)} ${record.year}`;

  return (
    <div className="max-w-4xl mx-auto space-y-4">

      {/* ── Back + Request Official Slip ── */}
      <div className="flex items-center justify-between">
        <Link href="/dashboard/my-payslips" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back To My Payslips
        </Link>
        <Link
          href="/dashboard/my-payslips/request"
          className="flex items-center gap-2 bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-sm transition-colors"
        >
          Request Official Slip →
        </Link>
      </div>

      {/* ── Payslip document ── */}
      <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">

        {/* Header — logo + PAYSLIP label */}
        <div className="flex items-center justify-between px-6 py-5 bg-[#FFF8E1] border-b border-[#FFB900]/20">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-[#FFB900] flex items-center justify-center shadow-sm">
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="12" cy="12" r="3" />
                <circle cx="4"  cy="6"  r="2" />
                <circle cx="20" cy="6"  r="2" />
                <circle cx="4"  cy="18" r="2" />
                <circle cx="20" cy="18" r="2" />
                <line x1="9"  y1="10.5" x2="6"  y2="7.5" />
                <line x1="15" y1="10.5" x2="18" y2="7.5" />
                <line x1="9"  y1="13.5" x2="6"  y2="16.5" />
                <line x1="15" y1="13.5" x2="18" y2="16.5" />
              </svg>
            </div>
            <span className="font-bold text-xl">
              <span className="text-[#FFB900]">Emp</span>
              <span className="text-[#D10056]">HCM</span>
            </span>
          </div>
          {/* Payslip label */}
          <div className="text-right">
            <p className="text-xs font-semibold text-gray-500 tracking-widest uppercase">Payslip</p>
            <p className="text-sm font-bold text-gray-900 mt-0.5">{monthLabel}</p>
            <span className="inline-block mt-1 text-xs px-2.5 py-0.5 rounded-full border border-green-500 text-green-600">
              {record.status.charAt(0) + record.status.slice(1).toLowerCase()}
            </span>
          </div>
        </div>

        {/* Employee info row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-0 border-b border-gray-100">
          {[
            { label: "Employee",    value: `${emp.firstName} ${emp.lastName}`.toUpperCase() },
            { label: "Department",  value: emp.department?.name ?? "—" },
            { label: "Position",    value: emp.position?.title ?? "—" },
            { label: "Employee ID", value: emp.empCode ?? "—" },
          ].map((item, i) => (
            <div key={i} className={`px-5 py-4 ${i < 3 ? "border-r border-gray-100" : ""}`}>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">{item.label}</p>
              <p className="text-sm font-semibold text-gray-900">{item.value}</p>
            </div>
          ))}
        </div>

        {/* Earnings + Deductions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">

          {/* Earnings */}
          <div className="px-6 py-5">
            <h3 className="text-sm font-semibold text-gray-800 mb-4">Earnings</h3>
            <div className="space-y-3">
              {[
                { label: "Basic Salary",           value: record.basicSalary },
                { label: "House Rent Allowance",   value: hra },
                { label: "Transport Allowance",    value: transport },
                { label: "Medical Allowance",      value: medical },
              ].map((r) => (
                <div key={r.label} className="flex items-center justify-between">
                  <span className="text-sm text-[#D10056]">{r.label}</span>
                  <span className="text-sm font-medium text-gray-900">{fmt(r.value)}</span>
                </div>
              ))}
            </div>
            {/* Gross Total */}
            <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-100">
              <span className="text-sm font-bold text-gray-900">Gross Total</span>
              <span className="text-sm font-bold text-gray-900">{fmt(gross)}</span>
            </div>
          </div>

          {/* Deductions */}
          <div className="px-6 py-5">
            <h3 className="text-sm font-semibold text-gray-800 mb-4">Deductions</h3>
            <div className="space-y-3">
              {[
                { label: "Income Tax",     value: incomeTax },
                { label: "Provident Fund", value: pf },
                { label: "EOBI",           value: eobi },
              ].map((r) => (
                <div key={r.label} className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">{r.label}</span>
                  <span className="text-sm font-medium text-red-500">− {fmt(r.value)}</span>
                </div>
              ))}
            </div>
            {/* Total Deductions */}
            <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-100">
              <span className="text-sm font-bold text-gray-900">Total Deductions</span>
              <span className="text-sm font-bold text-red-500">− {fmt(totalDed)}</span>
            </div>
          </div>
        </div>

        {/* Net Pay footer */}
        <div className="flex items-center justify-between px-6 py-5 bg-[#FFF8E1] border-t border-[#FFB900]/20">
          <div>
            <p className="text-xs font-semibold text-[#D10056] uppercase tracking-wide mb-0.5">Net Pay</p>
            <p className="text-xs text-gray-500">Credited to HBL ····4821 on {payDateStr}</p>
          </div>
          <p className="text-2xl font-bold text-[#FFB900]">{fmt(record.netPay)}</p>
        </div>
      </div>
    </div>
  );
}
