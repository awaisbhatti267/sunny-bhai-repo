import { db } from "@/lib/db";
import { formatDate, formatCurrency, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ExpenseApproveButton } from "@/components/expense/ExpenseApproveButton";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import { getMyEmployeeId, isEmployeeRole, requirePageTenant, viaEmployee } from "@/lib/tenant";
import { APPROVER_ROLES, hasAnyRole, PAYROLL_ROLES } from "@/lib/rbac";

const CATEGORIES = ["TRAVEL", "FOOD", "MEDICAL", "ACCOMMODATION", "COMMUNICATION", "OTHER"];

export async function ExpenseContent({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { from, to, status } = params;
  const page = parsePageParam(params.page);
  const tenant = await requirePageTenant();
  const employeeView = isEmployeeRole(tenant.role);
  const myEmployeeId = employeeView ? await getMyEmployeeId() : null;
  const canApprove = hasAnyRole(tenant.role, APPROVER_ROLES);
  const canMarkPaid = hasAnyRole(tenant.role, PAYROLL_ROLES);

  const dr = from || to ? {
    gte: from ? new Date(from) : new Date("2000-01-01"),
    lte: to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : new Date(),
  } : undefined;

  const selfScope = employeeView
    ? { employeeId: myEmployeeId ?? "__none__" }
    : {};

  const where = {
    ...viaEmployee(tenant.companyId),
    ...selfScope,
    ...(status ? { status } : {}),
    ...(dr ? { claimDate: dr } : {}),
  };

  const baseWhere = {
    ...viaEmployee(tenant.companyId),
    ...selfScope,
    ...(dr ? { claimDate: dr } : {}),
  };

  const [claims, total, statusGroups, categoryGroups] = await Promise.all([
    db.expenseClaim.findMany({
      where,
      select: {
        id: true,
        category: true,
        title: true,
        amount: true,
        claimDate: true,
        status: true,
        employee: {
          select: {
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: pageSkip(page),
    }),
    db.expenseClaim.count({ where }),
    db.expenseClaim.groupBy({
      by: ["status"],
      where: baseWhere,
      _count: { _all: true },
      _sum: { amount: true },
    }),
    db.expenseClaim.groupBy({
      by: ["category"],
      where,
      _count: { _all: true },
      _sum: { amount: true },
    }),
  ]);

  const byStatus = Object.fromEntries(statusGroups.map(g => [g.status, g]));
  const pending      = byStatus["PENDING"]?._count._all ?? 0;
  const approved     = byStatus["APPROVED"]?._count._all ?? 0;
  const totalPending = byStatus["PENDING"]?._sum.amount ?? 0;
  const totalPaid    = byStatus["PAID"]?._sum.amount ?? 0;
  const byCategory   = Object.fromEntries(categoryGroups.map(g => [g.category, g]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Expense Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} claims{from || to ? " · filtered by date" : ""}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <ExportCSVButton module="expense" from={from} to={to} />
          <Link href="/dashboard/expense/new"
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> New Claim
          </Link>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Claim Date Range:</span>
        <DateRangeFilter from={from} to={to} extraParams={status ? { status } : {}} />
        {/* Status filter */}
        <div className="flex gap-2 ml-auto flex-wrap">
          {["", "PENDING", "APPROVED", "PAID", "REJECTED"].map(s => {
            const href = s
              ? `/dashboard/expense?status=${s}${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`
              : `/dashboard/expense${from || to ? `?${from ? `from=${from}` : ""}${from && to ? "&" : ""}${to ? `to=${to}` : ""}` : ""}`;
            return (
              <Link key={s} href={href}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  (status ?? "") === s ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}>
                {s || "All"}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <p className="text-xl font-bold text-yellow-700">{pending}</p>
          <p className="text-sm text-yellow-600">Pending Claims</p>
          <p className="text-xs text-yellow-500 mt-1">{formatCurrency(totalPending)}</p>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="text-xl font-bold text-green-700">{approved}</p>
          <p className="text-sm text-green-600">Approved</p>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <p className="text-xl font-bold text-blue-700">{formatCurrency(totalPaid)}</p>
          <p className="text-sm text-blue-600">Total Paid</p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-xl font-bold text-slate-700">{total}</p>
          <p className="text-sm text-slate-600">Total Claims</p>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Claims by Category</h3>
        <div className="flex flex-wrap gap-3">
          {CATEGORIES.map(cat => {
            const g = byCategory[cat];
            const count = g?._count._all ?? 0;
            const catTotal = g?._sum.amount ?? 0;
            return count > 0 ? (
              <div key={cat} className="bg-slate-50 rounded-lg px-3 py-2 text-center min-w-20">
                <p className="text-sm font-bold text-slate-800">{count}</p>
                <p className="text-xs text-slate-500">{cat}</p>
                <p className="text-xs text-blue-600">{formatCurrency(catTotal)}</p>
              </div>
            ) : null;
          })}
        </div>
      </div>

      {/* Table */}
      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Employee", "Category", "Title", "Amount", "Claim Date", "Status", "Actions", ""].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {claims.map(claim => (
              <tr key={claim.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{claim.employee.firstName} {claim.employee.lastName}</p>
                  <p className="text-xs text-slate-500">{claim.employee.department.name}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{claim.category}</span>
                </td>
                <td className="px-4 py-3 text-slate-700">{claim.title}</td>
                <td className="px-4 py-3 font-semibold text-slate-800">{formatCurrency(claim.amount)}</td>
                <td className="px-4 py-3 text-slate-500">{formatDate(claim.claimDate)}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(claim.status)}`}>{claim.status}</span>
                </td>
                <td className="px-4 py-3">
                  <ExpenseApproveButton
                    claimId={claim.id}
                    status={claim.status}
                    canApprove={canApprove}
                    canMarkPaid={canMarkPaid}
                  />
                </td>
                <td className="px-4 py-3">
                  <Link href={`/dashboard/expense/${claim.id}`} className="text-xs text-blue-600 hover:underline">View</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {claims.length === 0 && (
          <div className="text-center py-12 text-slate-500">No expense claims found</div>
        )}
      </ResponsiveTable>

      <PaginationBar
        basePath="/dashboard/expense"
        page={page}
        total={total}
        params={{ status, from, to }}
      />
    </div>
  );
}
