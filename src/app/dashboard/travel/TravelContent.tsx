import { db } from "@/lib/db";
import { formatDate, formatCurrency, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { Plus, MapPin } from "lucide-react";
import { TravelApproveButton } from "@/components/travel/TravelApproveButton";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";
import { APPROVER_ROLES, hasAnyRole } from "@/lib/rbac";

export async function TravelContent({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { from, to, status } = params;
  const page = parsePageParam(params.page);
  const tenant = await requirePageTenant();
  const canApprove = hasAnyRole(tenant.role, APPROVER_ROLES);

  const dr = from || to ? {
    gte: from ? new Date(from) : new Date("2000-01-01"),
    lte: to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : new Date(),
  } : undefined;

  const where = {
    ...viaEmployee(tenant.companyId),
    ...(status ? { status } : {}),
    ...(dr ? { createdAt: dr } : {}),
  };

  const baseWhere = {
    ...viaEmployee(tenant.companyId),
    ...(dr ? { createdAt: dr } : {}),
  };

  const [requests, total, statusGroups, costAgg] = await Promise.all([
    db.travelRequest.findMany({
      where,
      select: {
        id: true,
        destination: true,
        purpose: true,
        departureDate: true,
        returnDate: true,
        transport: true,
        estimatedCost: true,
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
    db.travelRequest.count({ where }),
    db.travelRequest.groupBy({
      by: ["status"],
      where: baseWhere,
      _count: { _all: true },
    }),
    db.travelRequest.aggregate({
      where,
      _sum: { estimatedCost: true },
    }),
  ]);

  const countByStatus = Object.fromEntries(statusGroups.map(g => [g.status, g._count._all]));
  const pending  = countByStatus["PENDING"] ?? 0;
  const approved = countByStatus["APPROVED"] ?? 0;
  const totalCost = costAgg._sum.estimatedCost ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Travel Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} requests{from || to ? " · filtered by date" : ""}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <ExportCSVButton module="travel" from={from} to={to} />
          <Link href="/dashboard/travel/new"
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> New Request
          </Link>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Date Range:</span>
        <DateRangeFilter from={from} to={to} extraParams={status ? { status } : {}} />
        <div className="flex gap-2 ml-auto flex-wrap">
          {["", "PENDING", "APPROVED", "REJECTED"].map(s => {
            const href = s
              ? `/dashboard/travel?status=${s}${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`
              : `/dashboard/travel${from || to ? `?${from ? `from=${from}` : ""}${from && to ? "&" : ""}${to ? `to=${to}` : ""}` : ""}`;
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
          <p className="text-2xl font-bold text-yellow-700">{pending}</p>
          <p className="text-sm text-yellow-600">Pending</p>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-green-700">{approved}</p>
          <p className="text-sm text-green-600">Approved</p>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-blue-700">{total}</p>
          <p className="text-sm text-blue-600">Total Requests</p>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
          <p className="text-lg font-bold text-purple-700">{formatCurrency(totalCost)}</p>
          <p className="text-sm text-purple-600">Est. Total Cost</p>
        </div>
      </div>

      {/* Table */}
      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Employee", "Destination", "Purpose", "Travel Dates", "Transport", "Est. Cost", "Status", "Actions", ""].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {requests.map(r => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{r.employee.firstName} {r.employee.lastName}</p>
                  <p className="text-xs text-slate-500">{r.employee.department.name}</p>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    <span className="text-slate-700">{r.destination}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600 max-w-40 truncate">{r.purpose ?? "—"}</td>
                <td className="px-4 py-3 text-slate-600">
                  <p>{formatDate(r.departureDate)}</p>
                  <p className="text-xs text-slate-400">{r.returnDate ? `to ${formatDate(r.returnDate)}` : "One-way"}</p>
                </td>
                <td className="px-4 py-3">
                  {r.transport ? <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{r.transport}</span> : "—"}
                </td>
                <td className="px-4 py-3 text-slate-700">{r.estimatedCost != null ? formatCurrency(r.estimatedCost) : "—"}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(r.status)}`}>{r.status}</span>
                </td>
                <td className="px-4 py-3">
                  <TravelApproveButton
                    requestId={r.id}
                    status={r.status}
                    canApprove={canApprove}
                  />
                </td>
                <td className="px-4 py-3">
                  <Link href={`/dashboard/travel/${r.id}`} className="text-xs text-blue-600 hover:underline">View</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {requests.length === 0 && (
          <div className="text-center py-12 text-slate-500">No travel requests found</div>
        )}
      </ResponsiveTable>

      <PaginationBar
        basePath="/dashboard/travel"
        page={page}
        total={total}
        params={{ status, from, to }}
      />
    </div>
  );
}
