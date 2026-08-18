import { db } from "@/lib/db";
import { formatDate, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { Plus, UserMinus } from "lucide-react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import { requirePageTenant, viaEmployee } from "@/lib/tenant";

export default async function SeparationPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { from, to } = params;
  const page = parsePageParam(params.page);
  const tenant = await requirePageTenant();

  const dr = from || to ? {
    gte: from ? new Date(from) : new Date("2000-01-01"),
    lte: to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : new Date(),
  } : undefined;

  const where = {
    ...viaEmployee(tenant.companyId),
    ...(dr ? { lastWorkingDate: dr } : {}),
  };

  const [exits, total, statusGroups, pendingClearance] = await Promise.all([
    db.exitRecord.findMany({
      where,
      select: {
        id: true,
        separationType: true,
        lastWorkingDate: true,
        reason: true,
        clearanceStatus: true,
        settlementStatus: true,
        status: true,
        employee: {
          select: {
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
            position: { select: { title: true } },
          },
        },
      },
      orderBy: { lastWorkingDate: "desc" },
      take: PAGE_SIZE,
      skip: pageSkip(page),
    }),
    db.exitRecord.count({ where }),
    db.exitRecord.groupBy({
      by: ["status"],
      where,
      _count: { _all: true },
    }),
    db.exitRecord.count({ where: { ...where, clearanceStatus: "PENDING" } }),
  ]);

  const countByStatus = Object.fromEntries(statusGroups.map(g => [g.status, g._count._all]));
  const initiated = countByStatus["INITIATED"] ?? 0;
  const completed = countByStatus["COMPLETED"] ?? 0;
  const pending   = pendingClearance;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Separation Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} records{from || to ? " · filtered by last working date" : ""}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <ExportCSVButton module="separation" from={from} to={to} />
          <Link href="/dashboard/separation/new"
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> Initiate Exit
          </Link>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Last Working Date Range:</span>
        <DateRangeFilter from={from} to={to} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Exits", value: total, cls: "bg-slate-50 border-slate-200 text-slate-700" },
          { label: "Initiated", value: initiated, cls: "bg-yellow-50 border-yellow-200 text-yellow-700" },
          { label: "Completed", value: completed, cls: "bg-green-50 border-green-200 text-green-700" },
          { label: "Pending Clearance", value: pending, cls: "bg-red-50 border-red-200 text-red-700" },
        ].map(s => (
          <div key={s.label} className={`border rounded-xl p-4 ${s.cls}`}>
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-sm mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Employee", "Type", "Last Working Day", "Reason", "Clearance", "Settlement", "Status", ""].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {exits.map(e => (
              <tr key={e.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{e.employee.firstName} {e.employee.lastName}</p>
                  <p className="text-xs text-slate-500">{e.employee.department.name} · {e.employee.position.title}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">
                    {(e.separationType ?? "RESIGNATION").replace(/_/g, " ")}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-600">{formatDate(e.lastWorkingDate)}</td>
                <td className="px-4 py-3 text-slate-600 max-w-40 truncate">{e.reason ?? "—"}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(e.clearanceStatus)}`}>
                    {e.clearanceStatus}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(e.settlementStatus ?? "PENDING")}`}>
                    {e.settlementStatus ?? "PENDING"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(e.status)}`}>
                    {e.status.replace(/_/g, " ")}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Link href={`/dashboard/separation/${e.id}`} className="text-xs text-blue-600 hover:underline">View</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {exits.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            <UserMinus className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="font-medium">No separation records for this period</p>
          </div>
        )}
      </ResponsiveTable>

      <PaginationBar
        basePath="/dashboard/separation"
        page={page}
        total={total}
        params={{ from, to }}
      />
    </div>
  );
}
