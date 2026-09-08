import { db } from "@/lib/db";
import { formatCurrency, getStatusColor } from "@/lib/utils";
import { DollarSign, CheckCircle } from "lucide-react";
import Link from "next/link";
import { RunPayrollButton } from "@/components/payroll/RunPayrollButton";
import { BankExportButton } from "@/components/payroll/BankExportButton";
import { BulkMarkPaidButton } from "@/components/payroll/BulkMarkPaidButton";
import { PayrollEmployeeFilter } from "@/components/payroll/PayrollEmployeeFilter";
import { SelectedEmployeePanel } from "@/components/payroll/SelectedEmployeePanel";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import { employeeTenantWhere, getTenant, viaEmployee } from "@/lib/tenant";
import { RoleGate } from "@/components/auth/RoleGate";
import { PAYROLL_ROLES } from "@/lib/rbac";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export async function PayrollContent({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string; period?: string; page?: string; employeeId?: string; employeeSearch?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  const periodValue = params.period?.trim();
  const monthFromPeriod = periodValue ? parseInt(periodValue.split("-")[1] ?? String(now.getMonth() + 1), 10) : undefined;
  const yearFromPeriod = periodValue ? parseInt(periodValue.split("-")[0] ?? String(now.getFullYear()), 10) : undefined;
  const month = monthFromPeriod ?? parseInt(params.month ?? String(now.getMonth() + 1), 10);
  const year = yearFromPeriod ?? parseInt(params.year ?? String(now.getFullYear()), 10);
  const page = parsePageParam(params.page);
  const selectedEmployeeId = params.employeeId?.trim() || undefined;
  const employeeSearch = params.employeeSearch?.trim() ?? "";
  const tenant = await getTenant();
  const viaEmp = viaEmployee(tenant?.companyId ?? null);
  const employeeOptions = await db.employee.findMany({
    where: {
      ...employeeTenantWhere(tenant?.companyId ?? null),
      ...(employeeSearch
        ? {
            OR: [
              { firstName: { contains: employeeSearch, mode: "insensitive" } },
              { lastName: { contains: employeeSearch, mode: "insensitive" } },
              { empCode: { contains: employeeSearch, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      empCode: true,
      basicSalary: true,
    },
    take: 50,
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  });
  const selectedEmployee = selectedEmployeeId
    ? await db.employee.findFirst({
        where: {
          id: selectedEmployeeId,
          ...employeeTenantWhere(tenant?.companyId ?? null),
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          empCode: true,
          basicSalary: true,
          department: { select: { name: true } },
        },
      })
    : null;
  const where = {
    month,
    year,
    ...(selectedEmployeeId ? { employeeId: selectedEmployeeId } : {}),
    ...viaEmp,
  };

  // Heal stale open snapshots (employee salary changed after last payroll run).
  if (tenant?.companyId) {
    const { syncOpenPayrollMismatches } = await import(
      "@/lib/payroll-engine/sync-open-payroll"
    );
    await syncOpenPayrollMismatches({
      companyId: tenant.companyId,
      month,
      year,
      employeeId: selectedEmployeeId,
    });
  }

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
            basicSalary: true,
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

  const periodInputValue = `${year}-${String(month).padStart(2, "0")}`;
  const filterParams = {
    month: String(month),
    year: String(year),
    ...(selectedEmployeeId ? { employeeId: selectedEmployeeId } : {}),
    ...(employeeSearch ? { employeeSearch } : {}),
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payroll Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {selectedEmployee
              ? `Select a date range for ${selectedEmployee.firstName} ${selectedEmployee.lastName}`
              : `Manage payroll for all employees`}
          </p>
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
        </div>
      </div>

      {/* Employee Selection Section */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <p className="text-sm font-semibold text-slate-700 mb-3">Step 1: Select Employee</p>
        <PayrollEmployeeFilter
          employees={employeeOptions}
          selectedEmployeeId={selectedEmployeeId}
          initialSearch={employeeSearch}
        />
      </div>

      {/* Selected Employee Details Panel */}
      {selectedEmployee && (
        <SelectedEmployeePanel
          employee={selectedEmployee}
          month={month}
          year={year}
          stats={
            payrollRecords.length > 0
              ? {
                  basicSalary:
                    payrollRecords[0].basicSalary ||
                    payrollRecords[0].employee.basicSalary,
                  allowances: payrollRecords[0].allowances,
                  overtime: payrollRecords[0].overtime,
                  deductions: payrollRecords[0].deductions,
                  tax: payrollRecords[0].tax,
                  netPay: payrollRecords[0].netPay,
                  status: payrollRecords[0].status,
                }
              : {
                  basicSalary: selectedEmployee?.basicSalary ?? 0,
                  allowances: 0,
                  overtime: 0,
                  deductions: 0,
                  tax: 0,
                  netPay: 0,
                  status: "PENDING",
                }
          }
        />
      )}

      {/* Date and Filter Section */}
      {selectedEmployee && (
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-sm font-semibold text-slate-700 mb-3">Step 2: Select Date Range</p>
          <form method="get" action="/dashboard/payroll" className="flex flex-wrap gap-2 items-center">
            <input type="hidden" name="employeeId" defaultValue={selectedEmployeeId} />
            <input type="hidden" name="page" defaultValue="1" />
            <label className="text-sm text-slate-600">Period</label>
            <input
              type="month"
              name="period"
              defaultValue={periodInputValue}
              className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="text-sm bg-blue-600 text-white rounded-xl px-4 py-2 hover:bg-blue-700"
            >
              Load Data
            </button>
            <ExportCSVButton
              module="payroll"
              extraParams={{ month: String(month), year: String(year) }}
              label={`Export ${MONTHS[month - 1]} ${year}`}
            />
            <RoleGate role={tenant?.role} allow={PAYROLL_ROLES}>
              <BankExportButton month={month} year={year} />
              <RunPayrollButton month={month} year={year} />
              <BulkMarkPaidButton month={month} year={year} employeeId={selectedEmployeeId} />
            </RoleGate>
          </form>
        </div>
      )}

      {/* Non-selected view: show all employees with classic layout */}
      {!selectedEmployee && (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-sm font-semibold text-slate-700 mb-3">Or browse all employees by date</p>
            <form method="get" action="/dashboard/payroll" className="flex flex-wrap gap-2 items-center">
              <input type="hidden" name="page" defaultValue={page} />
              <label className="text-sm text-slate-600">Period</label>
              <input
                type="month"
                name="period"
                defaultValue={periodInputValue}
                className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                className="text-sm bg-slate-800 text-white rounded-xl px-4 py-2 hover:bg-slate-700"
              >
                Load
              </button>
              <ExportCSVButton
                module="payroll"
                extraParams={{ month: String(month), year: String(year) }}
                label={`Export ${MONTHS[month - 1]} ${year}`}
              />
              <RoleGate role={tenant?.role} allow={PAYROLL_ROLES}>
                <BankExportButton month={month} year={year} />
                <RunPayrollButton month={month} year={year} />
                <BulkMarkPaidButton month={month} year={year} />
              </RoleGate>
            </form>
          </div>

          {/* Summary Cards for all employees view */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {
                label: "Total Gross",
                value: formatCurrency(totalGross),
                icon: DollarSign,
                color: "text-blue-600",
              },
              {
                label: "Deductions & Tax",
                value: formatCurrency(totalDeductions),
                icon: DollarSign,
                color: "text-red-600",
              },
              {
                label: "Net Payable",
                value: formatCurrency(totalNet),
                icon: DollarSign,
                color: "text-green-600",
              },
              {
                label: "Processed",
                value: `${processed} / ${total}`,
                icon: CheckCircle,
                color: "text-slate-600",
              },
            ].map((c) => (
              <div key={c.label} className="bg-white border border-slate-200 rounded-xl p-4">
                <c.icon className={`w-5 h-5 mb-2 ${c.color}`} />
                <p className={`text-xl font-bold ${c.color}`}>{c.value}</p>
                <p className="text-xs text-slate-500 mt-0.5">{c.label}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Data Table */}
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
                  {formatCurrency(
                    r.basicSalary || r.employee.basicSalary
                  )}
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
