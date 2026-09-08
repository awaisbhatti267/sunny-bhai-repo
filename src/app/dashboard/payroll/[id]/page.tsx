import { db } from "@/lib/db";
import { formatCurrency } from "@/lib/utils";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Building2, User, Calendar, DollarSign } from "lucide-react";
import { PrintButton } from "@/components/payroll/PrintButton";
import { PayslipDownloadButton } from "@/components/payroll/PayslipDownloadButton";
import { MarkPaidButton } from "@/components/payroll/MarkPaidButton";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";
import { hasAnyRole, PAYROLL_ROLES } from "@/lib/rbac";
import { hasDocxPayslipTemplate, hasFillablePdfPayslipTemplate } from "@/lib/payslip-templates";
import { CompanyPayslipDownloadButton } from "@/components/payroll/CompanyPayslipDownloadButton";

const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

export default async function PayslipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const record = await db.payrollRecord.findFirst({
    where: { id, ...viaEmployee(tenant.companyId) },
    include: {
      employee: {
        include: {
          department: true,
          position: true,
        },
      },
    },
  });
  if (!record) notFound();

  const companyTemplate = await db.payslipTemplate.findFirst({
    where: { companyId: tenant.companyId, isActive: true },
  });
  const hasCompanyDocx = hasDocxPayslipTemplate(companyTemplate);
  const hasCompanyPdf = hasFillablePdfPayslipTemplate(companyTemplate);
  const emp = record.employee;
  const gross = record.basicSalary + record.allowances + record.overtime;
  const totalDeductions = record.deductions + record.tax;

  return (
    <div className="max-w-2xl space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Link href="/dashboard/payroll" className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div className="flex-1 min-w-[10rem]">
          <h1 className="text-xl font-bold text-slate-800">Payslip</h1>
          <p className="text-sm text-slate-500">{emp.firstName} {emp.lastName} · {MONTHS[record.month - 1]} {record.year}</p>
        </div>
        <MarkPaidButton
          recordId={record.id}
          status={record.status}
          canMarkPaid={hasAnyRole(tenant.role, PAYROLL_ROLES)}
        />
        <PayslipDownloadButton
          title={`Payslip-${emp.empCode}-${MONTHS[record.month - 1]}-${record.year}`}
        />
        {hasCompanyDocx && <CompanyPayslipDownloadButton payrollId={record.id} />}
        {hasCompanyPdf && (
          <CompanyPayslipDownloadButton
            payrollId={record.id}
            format="pdf"
            label="Company format (.pdf)"
          />
        )}
        <PrintButton title={`Payslip - ${emp.firstName} ${emp.lastName} - ${MONTHS[record.month - 1]} ${record.year}`} />
      </div>

      {(hasCompanyDocx || hasCompanyPdf) && (
        <div className="print:hidden rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Company templates active
          {hasCompanyDocx ? " · Word (.docx)" : ""}
          {hasCompanyPdf ? " · Fillable PDF" : ""}.
          EmpHCM slip below is the system copy.
        </div>
      )}

      {/* Payslip Document */}
      <div className="print-document bg-white border border-slate-200 rounded-2xl overflow-hidden print:border-0 print:rounded-none">
        {/* Header — solid blue on print so color survives Save as PDF */}
        <div className="print-letterhead bg-gradient-to-r from-slate-900 to-blue-900 text-white px-8 py-6 print:py-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center text-sm font-bold">EH</div>
                <span className="font-bold text-lg">EmpHCM</span>
              </div>
              <p className="text-sm text-blue-200">Human Capital Management Platform</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-blue-200">Pay Period</p>
              <p className="font-bold text-lg">{MONTHS[record.month - 1]} {record.year}</p>
              <p className={`text-xs mt-1 px-2 py-0.5 rounded-full inline-block ${
                record.status === "PAID" ? "bg-green-500" : record.status === "PROCESSED" ? "bg-blue-500" : "bg-yellow-500"
              }`}>{record.status}</p>
            </div>
          </div>
        </div>

        {/* Employee Info */}
        <div className="px-8 py-5 border-b border-slate-100 bg-slate-50">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { icon: User,       label: "Employee",   value: `${emp.firstName} ${emp.lastName}` },
              { icon: Building2,  label: "Department", value: emp.department.name },
              { icon: Building2,  label: "Position",   value: emp.position.title },
              { icon: Calendar,   label: "Employee ID", value: emp.empCode },
            ].map(i => (
              <div key={i.label} className="flex items-start gap-2">
                <div className="w-7 h-7 bg-white border border-slate-200 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                  <i.icon className="w-3.5 h-3.5 text-slate-500" />
                </div>
                <div>
                  <p className="text-xs text-slate-500">{i.label}</p>
                  <p className="text-sm font-semibold text-slate-800">{i.value}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Earnings & Deductions */}
        <div className="px-8 py-5">
          <div className="grid grid-cols-2 gap-8">
            {/* Earnings */}
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Earnings</p>
              <div className="space-y-2.5">
                {[
                  { label: "Basic Salary",  value: record.basicSalary },
                  { label: "Allowances",    value: record.allowances },
                  { label: "Overtime",      value: record.overtime },
                ].map(item => (
                  <div key={item.label} className="flex justify-between items-center py-1.5 border-b border-slate-50">
                    <span className="text-sm text-slate-700">{item.label}</span>
                    <span className={`text-sm font-semibold ${item.value > 0 ? "text-slate-800" : "text-slate-400"}`}>
                      {formatCurrency(item.value)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between items-center pt-1">
                  <span className="text-sm font-bold text-slate-700">Gross Pay</span>
                  <span className="text-sm font-bold text-green-600">{formatCurrency(gross)}</span>
                </div>
              </div>
            </div>

            {/* Deductions */}
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Deductions</p>
              <div className="space-y-2.5">
                {[
                  { label: "Deductions", value: record.deductions },
                  { label: "Income Tax", value: record.tax },
                ].map(item => (
                  <div key={item.label} className="flex justify-between items-center py-1.5 border-b border-slate-50">
                    <span className="text-sm text-slate-700">{item.label}</span>
                    <span className={`text-sm font-semibold ${item.value > 0 ? "text-red-600" : "text-slate-400"}`}>
                      -{formatCurrency(item.value)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between items-center pt-1">
                  <span className="text-sm font-bold text-slate-700">Total Deductions</span>
                  <span className="text-sm font-bold text-red-600">-{formatCurrency(totalDeductions)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Net Pay */}
          <div className="mt-6 bg-gradient-to-r from-blue-50 to-green-50 border border-blue-100 rounded-xl p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Net Pay (Take Home)</p>
                <p className="text-sm text-slate-600">{MONTHS[record.month - 1]} {record.year}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-blue-700">{formatCurrency(record.netPay)}</p>
              {record.paidAt && <p className="text-xs text-green-600 mt-0.5">Paid on {record.paidAt.toLocaleDateString()}</p>}
            </div>
          </div>
        </div>

        {record.notes && (
          <div className="px-8 pb-5 pt-0">
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3">
              <p className="text-xs font-semibold text-yellow-700 mb-0.5">Notes</p>
              <p className="text-sm text-yellow-800">{record.notes}</p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-8 py-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center text-xs text-slate-400">
          <span>Generated by EmpHCM Platform</span>
          <span>This is a computer-generated document</span>
        </div>
      </div>
    </div>
  );
}
