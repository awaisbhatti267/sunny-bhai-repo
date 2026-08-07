import { db } from "@/lib/db";
import { formatDate, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { Plus, Calendar } from "lucide-react";
import { LeaveApprovalButton } from "@/components/leave/LeaveApprovalButton";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { getTenant, viaEmployee, companyTenantWhere } from "@/lib/tenant";
import { APPROVER_ROLES, hasAnyRole } from "@/lib/rbac";

export default async function LeavePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; from?: string; to?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { status, from, to } = params;
  const page = parsePageParam(params.page);
  const tenant = await getTenant();
  const viaEmp = viaEmployee(tenant?.companyId ?? null);
  const co = companyTenantWhere(tenant?.companyId ?? null);

  const dr = from || to ? {
    gte: from ? new Date(from) : new Date("2000-01-01"),
    lte: to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : new Date(),
  } : undefined;

  const where = {
    ...viaEmp,
    ...(status ? { status } : {}),
    ...(dr ? { createdAt: dr } : {}),
  };

  const baseWhere = {
    ...viaEmp,
    ...(dr ? { createdAt: dr } : {}),
  };

  const [leaves, total, leaveTypes, statusGroups] = await Promise.all([
    db.leaveRequest.findMany({
      where,
      select: {
        id: true,
        status: true,
        fromDate: true,
        toDate: true,
        totalDays: true,
        reason: true,
        employee: {
          select: {
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
          },
        },
        leaveType: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: pageSkip(page),
    }),
    db.leaveRequest.count({ where }),
    db.leaveType.findMany({ where: co }),
    db.leaveRequest.groupBy({
      by: ["status"],
      where: baseWhere,
      _count: { _all: true },
    }),
  ]);

  const countByStatus = Object.fromEntries(statusGroups.map(g => [g.status, g._count._all]));
  const pending  = countByStatus["PENDING"] ?? 0;
  const approved = countByStatus["APPROVED"] ?? 0;
  const rejected = countByStatus["REJECTED"] ?? 0;
  const canApprove = hasAnyRole(tenant?.role, APPROVER_ROLES);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Leave Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} requests{from || to ? ` · filtered by date` : ""}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <ExportCSVButton module="leave" from={from} to={to} />
          <Link href="/dashboard/leave/calendar"
            className="flex items-center gap-1.5 text-sm border border-slate-200 text-slate-700 rounded-xl px-3 py-2 hover:bg-slate-50">
            <Calendar className="w-4 h-4" /> Calendar
          </Link>
          <Link href="/dashboard/leave/new"
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> New Request
          </Link>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Date Range:</span>
        <DateRangeFilter from={from} to={to} extraParams={status ? { status } : {}} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-yellow-700">{pending}</p>
          <p className="text-sm text-yellow-600 mt-0.5">Pending Approval</p>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-green-700">{approved}</p>
          <p className="text-sm text-green-600 mt-0.5">Approved</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-red-700">{rejected}</p>
          <p className="text-sm text-red-600 mt-0.5">Rejected</p>
        </div>
      </div>

      {/* Leave Types */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Leave Types</h3>
        <div className="flex flex-wrap gap-2">
          {leaveTypes.map(lt => (
            <div key={lt.id} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
              <span className="text-sm font-medium text-slate-700">{lt.name}</span>
              <span className="text-xs text-slate-500">{lt.allowedDays} days</span>
              <span className={`text-xs px-1.5 py-0.5 rounded ${lt.isPaid ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                {lt.isPaid ? "Paid" : "Unpaid"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Status Filter */}
      <div className="flex gap-2 flex-wrap">
        {["", "PENDING", "APPROVED", "REJECTED", "CANCELLED"].map(s => {
          const href = s
            ? `/dashboard/leave?status=${s}${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`
            : `/dashboard/leave${from || to ? `?${from ? `from=${from}` : ""}${from && to ? "&" : ""}${to ? `to=${to}` : ""}` : ""}`;
          return (
            <Link
              key={s}
              href={href}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                (status ?? "") === s
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {s || "All"}
            </Link>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Employee", "Leave Type", "From", "To", "Days", "Reason", "Status", "Actions"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {leaves.map((leave) => (
              <tr key={leave.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{leave.employee.firstName} {leave.employee.lastName}</p>
                  <p className="text-xs text-slate-500">{leave.employee.department.name}</p>
                </td>
                <td className="px-4 py-3 text-slate-600">{leave.leaveType.name}</td>
                <td className="px-4 py-3 text-slate-600">{formatDate(leave.fromDate)}</td>
                <td className="px-4 py-3 text-slate-600">{formatDate(leave.toDate)}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{leave.totalDays}</td>
                <td className="px-4 py-3 text-slate-600 max-w-48 truncate">{leave.reason}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(leave.status)}`}>{leave.status}</span>
                </td>
                <td className="px-4 py-3">
                  <LeaveApprovalButton
                    leaveId={leave.id}
                    status={leave.status}
                    canApprove={canApprove}
                    canCancel
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {leaves.length === 0 && (
          <div className="text-center py-12 text-slate-500">No leave requests found</div>
        )}
      </div>

      <PaginationBar
        basePath="/dashboard/leave"
        page={page}
        total={total}
        params={{ status, from, to }}
      />
    </div>
  );
}
