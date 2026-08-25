import { db } from "@/lib/db";
import { formatCurrency, getStatusColor } from "@/lib/utils";
import { DollarSign, CheckCircle } from "lucide-react";
import Link from "next/link";
import { RunPayrollButton } from "@/components/payroll/RunPayrollButton";
import { BankExportButton } from "@/components/payroll/BankExportButton";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import { getTenant, viaEmployee } from "@/lib/tenant";
import { RoleGate } from "@/components/auth/RoleGate";
import { PAYROLL_ROLES } from "@/lib/rbac";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export async function PayrollContent({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string; page?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  const month = parseInt(params.month ?? String(now.getMonth() + 1));
  const year  = parseInt(params.year ?? String(now.getFullYear()));
  const page = parsePageParam(params.page);
  const tenant = await getTenant();
  const viaEmp = viaEmployee(tenant?.companyId ?? null);
  const where = { month, year, ...viaEmp };

  const [payrollRecords, total, aggregates, processed] = await Promise.all([
    db.payrollRecord.findMany({
      where,
      select: {
        id: true,
        basicSalary: true,
        allowances: true,
        overtime: true,
        deductions: true,
        tax: true,
        netPay: true,
        status: true,
        employee: {
          select: {
            firstName: true,
            lastName: true,
            empCode: true,
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { employee: { firstName: "asc" } },
      take: PAGE_SIZE,
      skip: pageSkip(page),
    }),
    db.payrollRecord.count({ where }),
    db.payrollRecord.aggregate({
      where,
      _sum: {
        basicSalary: true,
        allowances: true,
        overtime: true,
        deductions: true,
        tax: true,
        netPay: true,
      },
    }),
    db.payrollRecord.count({
      where: { ...where, status: { in: ["PROCESSED", "PAID"] } },
    }),
  ]);

  const sum = aggregates._sum;
  const totalGross = (sum.basicSalary ?? 0) + (sum.allowances ?? 0) + (sum.overtime ?? 0);
  const totalDeductions = (sum.deductions ?? 0) + (sum.tax ?? 0);
  const totalNet = sum.netPay ?? 0;
  const pageBasic = payrollRecords.reduce((s, r) => s + r.basicSalary, 0);
  const pageAllow = payrollRecords.reduce((s, r) => s + r.allowances, 0);
  const pageOt = payrollRecords.reduce((s, r) => s + r.overtime, 0);
  const pageDed = payrollRecords.reduce((s, r) => s + r.deductions, 0);
  const pageTax = payrollRecords.reduce((s, r) => s + r.tax, 0);
  const pageNet = payrollRecords.reduce((s, r) => s + r.netPay, 0);

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 3 + i);
  const filterParams = { month: String(month), year: String(year) };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Payroll Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">{MONTHS[month - 1]} {year} · {total} employees</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <Link
            href="/dashboard/payroll/overtime"
            className="text-sm border border-indigo-200 bg-indigo-50 text-indigo-800 rounded-xl px-3 py-2 font-semibold hover:bg-indigo-100"
          >
            OT Approval
          </Link>
          <Link
            href="/dashboard/settings/payroll"
            className="text-sm border border-slate-200 bg-white text-slate-700 rounded-xl px-3 py-2 font-semibold hover:bg-slate-50"
          >
            Payroll Settings
          </Link>
          <Link
            href="/dashboard/payroll/payslip-requests"
            className="text-sm border border-amber-200 bg-amber-50 text-amber-800 rounded-xl px-3 py-2 font-semibold hover:bg-amber-100"
          >
            Payslip Requests
          </Link>
          <form className="flex gap-2">
            <select name="month" defaultValue={month}
              className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
            <select name="year" defaultValue={year}
              className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <button type="submit" className="text-sm bg-slate-800 text-white rounded-xl px-4 py-2 hover:bg-slate-700">Load</button>
          </form>
          <ExportCSVButton
            module="payroll"
            extraParams={{ month: String(month), year: String(year) }}
            label={`Export ${MONTHS[month - 1]} ${year}`}
          />
          <RoleGate role={tenant?.role} allow={PAYROLL_ROLES}>
            <BankExportButton month={month} year={year} />
            <RunPayrollButton month={month} year={year} />
          </RoleGate>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Gross", value: formatCurrency(totalGross), icon: DollarSign, color: "text-blue-600" },
          { label: "Deductions & Tax", value: formatCurrency(totalDeductions), icon: DollarSign, color: "text-red-600" },
          { label: "Net Payable", value: formatCurrency(totalNet), icon: DollarSign, color: "text-green-600" },
          { label: "Processed", value: `${processed} / ${total}`, icon: CheckCircle, color: "text-slate-600" },
        ].map((c) => (
          <div key={c.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <c.icon className={`w-5 h-5 mb-2 ${c.color}`} />
            <p className={`text-xl font-bold ${c.color}`}>{c.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{c.label}</p>
          </div>
        ))}
      </div>

      <ResponsiveTable>
        <table className="w-full text-sm min-w-[960px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {[
                "Employee",
                "Department",
                "Status",
                "Basic Salary",
                "Allowances",
                "Overtime",
                "Deductions",
                "Tax",
                "Net Pay",
                "",
              ].map((h) => (
                <th
                  key={h || "actions"}
                  className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide whitespace-nowrap"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payrollRecords.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">
                    {r.employee.firstName} {r.employee.lastName}
                  </p>
                  <p className="text-xs text-slate-500">{r.employee.empCode}</p>
                </td>
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                  {r.employee.department.name}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <span
                    className={`inline-block text-xs px-2.5 py-0.5 rounded-full font-medium whitespace-nowrap ${getStatusColor(r.status)}`}
                  >
                    {r.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                  {formatCurrency(r.basicSalary)}
                </td>
                <td className="px-4 py-3 text-green-600 whitespace-nowrap">
                  +{formatCurrency(r.allowances)}
                </td>
                <td className="px-4 py-3 text-green-600 whitespace-nowrap">
                  +{formatCurrency(r.overtime)}
                </td>
                <td className="px-4 py-3 text-red-600 whitespace-nowrap">
                  -{formatCurrency(r.deductions)}
                </td>
                <td className="px-4 py-3 text-red-600 whitespace-nowrap">
                  -{formatCurrency(r.tax)}
                </td>
                <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                  {formatCurrency(r.netPay)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <a
                    href={`/dashboard/payroll/${r.id}`}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    Payslip
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
          {payrollRecords.length > 0 && (
            <tfoot className="bg-slate-50 border-t border-slate-200">
              <tr>
                <td colSpan={3} className="px-4 py-3 font-semibold text-slate-700">
                  Page total
                </td>
                <td className="px-4 py-3 font-semibold whitespace-nowrap">
                  {formatCurrency(pageBasic)}
                </td>
                <td className="px-4 py-3 font-semibold text-green-600 whitespace-nowrap">
                  {formatCurrency(pageAllow)}
                </td>
                <td className="px-4 py-3 font-semibold text-green-600 whitespace-nowrap">
                  {formatCurrency(pageOt)}
                </td>
                <td className="px-4 py-3 font-semibold text-red-600 whitespace-nowrap">
                  {formatCurrency(pageDed)}
                </td>
                <td className="px-4 py-3 font-semibold text-red-600 whitespace-nowrap">
                  {formatCurrency(pageTax)}
                </td>
                <td className="px-4 py-3 font-semibold text-blue-600 whitespace-nowrap">
                  {formatCurrency(pageNet)}
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
        {payrollRecords.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <p className="font-medium">No payroll records for this period</p>
            <p className="text-sm mt-1">Click &quot;Run Payroll&quot; to generate records</p>
          </div>
        )}
      </ResponsiveTable>
      <PaginationBar
        basePath="/dashboard/payroll"
        page={page}
        total={total}
        params={filterParams}
      />
    </div>
  );
}
