import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";
import Link from "next/link";
import { Bell, Plus, CheckCircle } from "lucide-react";
import { AutoGenerateButton } from "@/components/alerts/AutoGenerateButton";
import { MarkAlertsSentButton } from "@/components/alerts/MarkAlertsSentButton";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { requirePageTenant, companyTenantWhere } from "@/lib/tenant";

const alertTypeColors: Record<string, string> = {
  EVENT: "bg-sky-100 text-sky-700",
  CUSTOM: "bg-indigo-100 text-indigo-700",
  BIRTHDAY: "bg-pink-100 text-pink-700",
  ANNIVERSARY: "bg-purple-100 text-purple-700",
  PROBATION_END: "bg-yellow-100 text-yellow-700",
  CONTRACT_END: "bg-orange-100 text-orange-700",
  LEAVE_BALANCE: "bg-blue-100 text-blue-700",
  DOCUMENT_EXPIRY: "bg-red-100 text-red-700",
};

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; type?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { from, to, type } = params;
  const page = parsePageParam(params.page);
  const tenant = await requirePageTenant();

  const dr = from || to ? {
    gte: from ? new Date(from) : new Date("2000-01-01"),
    lte: to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : new Date(),
  } : undefined;

  const where = {
    ...companyTenantWhere(tenant.companyId),
    ...(type ? { type } : {}),
    ...(dr ? { scheduledAt: dr } : {}),
  };

  const baseWhere = {
    ...companyTenantWhere(tenant.companyId),
    ...(dr ? { scheduledAt: dr } : {}),
  };

  const [alerts, total, sentCount, typeGroups] = await Promise.all([
    db.alert.findMany({
      where,
      select: {
        id: true,
        title: true,
        type: true,
        message: true,
        targetRole: true,
        venue: true,
        scheduledAt: true,
        isSent: true,
        sentAt: true,
        targetDepartment: { select: { name: true } },
      },
      orderBy: { scheduledAt: "asc" },
      take: PAGE_SIZE,
      skip: pageSkip(page),
    }),
    db.alert.count({ where }),
    db.alert.count({ where: { ...baseWhere, isSent: true } }),
    db.alert.groupBy({
      by: ["type"],
      where: baseWhere,
      _count: { _all: true },
    }),
  ]);

  const baseTotal = Object.values(
    Object.fromEntries(typeGroups.map(g => [g.type, g._count._all]))
  ).reduce((a, b) => a + b, 0);
  const sent = sentCount;
  const pending = baseTotal - sent;
  const countByType = Object.fromEntries(typeGroups.map(g => [g.type, g._count._all]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Scheduled Alerts</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total} alerts{from || to ? " · filtered by date" : ""} · email goes to
            all active employees
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <ExportCSVButton module="alerts" from={from} to={to} />
          <MarkAlertsSentButton />
          <AutoGenerateButton />
          <Link href="/dashboard/alerts/new"
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> Create Alert
          </Link>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Scheduled Date Range:</span>
        <DateRangeFilter from={from} to={to} extraParams={type ? { type } : {}} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-yellow-700">{pending}</p>
          <p className="text-sm text-yellow-600">Pending</p>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-green-700">{sent}</p>
          <p className="text-sm text-green-600">Sent</p>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-blue-700">{baseTotal}</p>
          <p className="text-sm text-blue-600">Total Alerts</p>
        </div>
      </div>

      {/* Alert Type Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Filter by Type</h3>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/dashboard/alerts${from || to ? `?${from ? `from=${from}` : ""}${from && to ? "&" : ""}${to ? `to=${to}` : ""}` : ""}`}
            className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
              !type ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            All Types
          </Link>
          {Object.entries(alertTypeColors).map(([t, cls]) => {
            const count = countByType[t] ?? 0;
            const href = `/dashboard/alerts?type=${t}${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`;
            return (
              <Link
                key={t}
                href={href}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5 ${
                  type === t ? "ring-2 ring-blue-500" : ""
                } ${cls}`}
              >
                {t.replace(/_/g, " ")}
                {count > 0 && <span className="font-bold">{count}</span>}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Alerts List */}
      <div className="space-y-2">
        {alerts.map(alert => (
          <div key={alert.id}
            className={`bg-white border rounded-xl p-4 flex items-start gap-4 ${
              alert.isSent ? "opacity-60 border-slate-200" : "border-slate-200 hover:shadow-sm"
            }`}>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${alertTypeColors[alert.type] ?? "bg-slate-100 text-slate-600"}`}>
              {alert.isSent ? <CheckCircle className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-800">{alert.title}</h3>
                <span className={`text-xs px-2 py-0.5 rounded-full ${alertTypeColors[alert.type] ?? "bg-slate-100 text-slate-600"}`}>
                  {alert.type.replace(/_/g, " ")}
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-0.5">{alert.message}</p>
              <div className="flex items-center gap-4 mt-1.5 text-xs text-slate-400 flex-wrap">
                <span>Scheduled: {formatDateTime(alert.scheduledAt)}</span>
                <span>
                  Target:{" "}
                  {alert.targetDepartment?.name
                    ? `${alert.targetDepartment.name} dept`
                    : alert.targetRole.replace(/_/g, " ")}
                </span>
                {alert.venue && <span>Venue: {alert.venue}</span>}
                {alert.sentAt && <span>Sent: {formatDateTime(alert.sentAt)}</span>}
              </div>
            </div>
            <div>
              {alert.isSent
                ? <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">Sent</span>
                : <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full">Scheduled</span>}
            </div>
          </div>
        ))}
        {alerts.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="font-medium">No alerts for this period</p>
            <p className="text-sm mt-1">Try adjusting the date range or create new alerts</p>
          </div>
        )}
      </div>

      <PaginationBar
        basePath="/dashboard/alerts"
        page={page}
        total={total}
        params={{ from, to, type }}
      />
    </div>
  );
}
