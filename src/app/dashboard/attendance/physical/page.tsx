import { headers } from "next/headers";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, getStatusColor } from "@/lib/utils";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import {
  PaginationBar,
  PAGE_SIZE,
  parsePageParam,
  pageSkip,
} from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import { getTenant, employeeTenantWhere } from "@/lib/tenant";
import { PhysicalAttendanceTools } from "@/components/attendance/PhysicalAttendanceTools";
import { Fingerprint } from "lucide-react";
import Link from "next/link";
import { PHYSICAL_EXPECTED_HOURS } from "@/lib/physical-attendance";

export default async function PhysicalAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; from?: string; to?: string; page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePageParam(params.page);
  const tenant = await getTenant();
  const companyId = tenant?.companyId ?? null;
  const empW = employeeTenantWhere(companyId);
  const today = new Date().toISOString().split("T")[0];

  let whereClause: { date: { gte: Date; lte: Date } };
  let displayLabel = "";

  if (params.from || params.to) {
    const fromDate = params.from ? new Date(params.from) : new Date("2000-01-01");
    const toDate = params.to ? new Date(params.to) : new Date();
    fromDate.setHours(0, 0, 0, 0);
    toDate.setHours(23, 59, 59, 999);
    whereClause = { date: { gte: fromDate, lte: toDate } };
    displayLabel = `${params.from ?? "start"} → ${params.to ?? "today"}`;
  } else {
    const dateStr = params.date ?? today;
    const sel = new Date(dateStr);
    const start = new Date(sel);
    start.setHours(0, 0, 0, 0);
    const end = new Date(sel);
    end.setHours(23, 59, 59, 999);
    whereClause = { date: { gte: start, lte: end } };
    displayLabel = dateStr;
  }

  const where = {
    ...whereClause,
    ...(companyId ? { companyId } : { companyId: "__none__" }),
  };

  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || "http";
  const admsBaseUrl = `${proto}://${host}`;

  const [rows, total, devices, sampleEmp, unmatched, statusGroups] =
    await Promise.all([
      db.physicalAttendance.findMany({
        where,
        select: {
          id: true,
          date: true,
          checkIn: true,
          checkOut: true,
          workHours: true,
          expectedHours: true,
          status: true,
          source: true,
          employee: {
            select: {
              firstName: true,
              lastName: true,
              empCode: true,
              biometricPin: true,
              department: { select: { name: true } },
            },
          },
          device: { select: { name: true, location: true } },
        },
        orderBy: [{ date: "desc" }, { checkIn: "asc" }],
        take: PAGE_SIZE,
        skip: pageSkip(page),
      }),
      db.physicalAttendance.count({ where }),
      companyId
        ? db.biometricDevice.findMany({
            where: { companyId },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      companyId
        ? db.employee.findFirst({
            where: { status: "ACTIVE", ...empW },
            select: { empCode: true },
            orderBy: { createdAt: "asc" },
          })
        : Promise.resolve(null),
      companyId
        ? db.biometricPunch.count({
            where: { companyId, matched: false },
          })
        : Promise.resolve(0),
      db.physicalAttendance.groupBy({
        by: ["status"],
        where,
        _count: { _all: true },
      }),
    ]);

  const countByStatus = Object.fromEntries(
    statusGroups.map((g) => [g.status, g._count._all])
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Fingerprint className="w-5 h-5 text-[var(--brand-primary)]" />
            Physical Attendance
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Gate / biometric punches (09:00–19:00, {PHYSICAL_EXPECTED_HOURS}h).
            Web Attendance stays separate (Hybrid).
          </p>
        </div>
        <Link
          href="/dashboard/attendance"
          className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
        >
          ← Web Attendance
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Records", value: total },
          { label: "Present", value: countByStatus["PRESENT"] ?? 0 },
          {
            label: "Late / Incomplete",
            value:
              (countByStatus["LATE"] ?? 0) + (countByStatus["INCOMPLETE"] ?? 0),
          },
          { label: "Unmatched punches", value: unmatched },
        ].map((c) => (
          <div
            key={c.label}
            className="bg-white border border-slate-200 rounded-xl px-4 py-3"
          >
            <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">
              {c.label}
            </p>
            <p className="text-xl font-bold text-slate-800 mt-0.5">{c.value}</p>
          </div>
        ))}
      </div>

      <PhysicalAttendanceTools
        devices={devices.map((d) => ({
          id: d.id,
          serialNumber: d.serialNumber,
          name: d.name,
          location: d.location,
          authKey: d.authKey,
          isActive: d.isActive,
          lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
        }))}
        sampleEmpCode={sampleEmp?.empCode ?? ""}
        admsBaseUrl={admsBaseUrl}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">
          Showing: <span className="font-semibold">{displayLabel}</span>
        </p>
        <DateRangeFilter from={params.from} to={params.to} />
      </div>

      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wide">
              <th className="px-4 py-3 font-semibold">Date</th>
              <th className="px-4 py-3 font-semibold">Employee</th>
              <th className="px-4 py-3 font-semibold">Dept</th>
              <th className="px-4 py-3 font-semibold">Check in</th>
              <th className="px-4 py-3 font-semibold">Check out</th>
              <th className="px-4 py-3 font-semibold">Hours</th>
              <th className="px-4 py-3 font-semibold">Source</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-10 text-center text-slate-500 text-sm"
                >
                  No physical attendance yet. Use{" "}
                  <strong>Test punch</strong> or connect a device.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 whitespace-nowrap">
                    {formatDate(r.date)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">
                      {r.employee.firstName} {r.employee.lastName}
                    </p>
                    <p className="text-xs text-slate-400 font-mono">
                      {r.employee.empCode}
                      {r.employee.biometricPin
                        ? ` · PIN ${r.employee.biometricPin}`
                        : ""}
                    </p>
                  </td>
                    <td className="px-4 py-3 text-slate-600">
                      {r.employee.department?.name ?? "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.checkIn ? formatDateTime(r.checkIn) : "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.checkOut ? formatDateTime(r.checkOut) : "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.workHours != null
                        ? `${r.workHours}h / ${r.expectedHours}h`
                        : `— / ${r.expectedHours}h`}
                      {r.device?.name ? (
                        <p className="text-[10px] text-slate-400">
                          {r.device.name}
                          {r.device.location ? ` · ${r.device.location}` : ""}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600">
                        {r.source}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${getStatusColor(r.status)}`}
                      >
                        {r.status.replace(/_/g, " ")}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
      </ResponsiveTable>
      <PaginationBar
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        basePath="/dashboard/attendance/physical"
        params={{
          date: params.date,
          from: params.from,
          to: params.to,
        }}
      />
    </div>
  );
}
