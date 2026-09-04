import { db } from "@/lib/db";
import { formatCurrency } from "@/lib/utils";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Building2, User, Calendar, DollarSign } from "lucide-react";
import { getMyEmployeeId, requirePageTenant } from "@/lib/tenant";
import { canEmployeeDownloadPayslip } from "@/lib/payslip-access";
import { PayslipDownloadButton } from "@/components/payroll/PayslipDownloadButton";
import { AutoDownloadTrigger } from "@/components/payroll/AutoDownloadTrigger";
import { CompanyPayslipPdfButton } from "@/components/payroll/CompanyPayslipPdfButton";
import { mergePayslipTemplate, payslipMergeVars } from "@/lib/payslip-templates";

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

export default async function MyPayslipDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ requestId?: string; download?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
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

  const allowDownload = await canEmployeeDownloadPayslip({
    employeeId: myId,
    companyId: tenant.companyId,
    payrollRecordId: record.id,
    requestId: sp.requestId,
  });

  const companyTemplate = await db.payslipTemplate.findFirst({
    where: { companyId: tenant.companyId, isActive: true },
    include: { company: { select: { name: true, currency: true } } },
  });

  const emp = record.employee;
  const gross = record.basicSalary + record.allowances + record.overtime;
  const totalDeductions = record.deductions + record.tax;
  const net = record.netPay;
  const title = `Payslip-${emp.empCode}-${MONTHS[record.month - 1]}-${record.year}`;
  const mergedCompanySlip = companyTemplate
    ? mergePayslipTemplate(
        companyTemplate.content,
        payslipMergeVars({
          companyName: companyTemplate.company.name,
          currency: companyTemplate.company.currency,
          employee: emp,
          record,
        })
      )
    : null;
  const mappedCompanyTemplate = companyTemplate?.referenceUrl && companyTemplate.fieldMappings && companyTemplate.fieldMappings !== "[]"
    ? companyTemplate
    : null;

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center gap-3 print:hidden">
        <Link
          href="/dashboard/my-payslips"
          className="p-2 hover:bg-slate-100 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800">My Payslip</h1>
          <p className="text-sm text-slate-500">
            {MONTHS[record.month - 1]} {record.year}
            {allowDownload
              ? " · Download unlocked (HR approved)"
              : " · View only"}
          </p>
        </div>
        {allowDownload ? (
          <PayslipDownloadButton title={title} />
        ) : (
          <Link
            href="/dashboard/my-payslips"
            className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
          >
            Request official slips →
          </Link>
        )}
      </div>

      {allowDownload && sp.download === "1" && (
        <AutoDownloadTrigger title={title} />
      )}

      <div className="print-document bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="print-letterhead bg-gradient-to-r from-slate-900 to-blue-900 text-white px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-bold text-lg">EmpHCM</span>
              <p className="text-sm text-blue-200">Payslip</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-lg">
                {MONTHS[record.month - 1]} {record.year}
              </p>
              <p className="text-xs mt-1 opacity-90">{record.status}</p>
            </div>
          </div>
        </div>

        <div className="px-8 py-5 border-b border-slate-100 bg-slate-50 grid grid-cols-2 gap-4">
          {[
            {
              icon: User,
              label: "Employee",
              value: `${emp.firstName} ${emp.lastName}`,
            },
            { icon: Building2, label: "Department", value: emp.department.name },
            { icon: Building2, label: "Position", value: emp.position.title },
            { icon: Calendar, label: "Employee ID", value: emp.empCode },
          ].map((i) => (
            <div key={i.label} className="flex items-start gap-2">
              <i.icon className="w-3.5 h-3.5 text-slate-500 mt-1" />
              <div>
                <p className="text-xs text-slate-500">{i.label}</p>
                <p className="text-sm font-semibold text-slate-800">{i.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="px-8 py-5 grid grid-cols-2 gap-8">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              Earnings
            </p>
            {[
              { label: "Basic Salary", value: record.basicSalary },
              { label: "Allowances", value: record.allowances },
              { label: "Overtime", value: record.overtime },
            ].map((item) => (
              <div
                key={item.label}
                className="flex justify-between text-sm py-1 border-b border-slate-50"
              >
                <span>{item.label}</span>
                <span className="font-semibold">{formatCurrency(item.value)}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm font-bold pt-1">
              <span>Gross</span>
              <span className="text-emerald-600">{formatCurrency(gross)}</span>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              Deductions
            </p>
            {[
              { label: "Deductions", value: record.deductions },
              { label: "Tax", value: record.tax },
            ].map((item) => (
              <div
                key={item.label}
                className="flex justify-between text-sm py-1 border-b border-slate-50"
              >
                <span>{item.label}</span>
                <span className="font-semibold text-red-600">
                  -{formatCurrency(item.value)}
                </span>
              </div>
            ))}
            <div className="flex justify-between text-sm font-bold pt-1">
              <span>Total deductions</span>
              <span className="text-red-600">
                -{formatCurrency(totalDeductions)}
              </span>
            </div>
          </div>
        </div>

        <div className="mx-8 mb-6 rounded-xl bg-[var(--brand-primary-soft)] border border-[var(--brand-primary)]/15 p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--brand-primary)] flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-[var(--brand-on-primary)]" />
            </div>
            <p className="text-sm text-slate-600">Net pay</p>
          </div>
          <p className="text-2xl font-bold text-[var(--brand-primary)]">
            {formatCurrency(net)}
          </p>
        </div>
      </div>

      {mergedCompanySlip && (
        <section className="space-y-3 print:break-before-page">
          <div className="flex items-center justify-between gap-3 print:hidden">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Company salary slip</h2>
              <p className="text-xs text-slate-500">Generated from your company&apos;s active template</p>
            </div>
            {allowDownload && mappedCompanyTemplate && (
              <CompanyPayslipPdfButton templateId={mappedCompanyTemplate.id} recordId={record.id} title={title} />
            )}
            {allowDownload && <PayslipDownloadButton title={`${title}-Company-Format`} />}
          </div>
          <div className="print-document whitespace-pre-wrap rounded-2xl border border-slate-200 bg-white p-8 font-sans text-sm leading-7 text-slate-800 shadow-sm">
            {mergedCompanySlip}
          </div>
        </section>
      )}
    </div>
  );
}
