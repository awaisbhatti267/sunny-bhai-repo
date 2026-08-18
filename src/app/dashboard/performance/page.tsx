import { db } from "@/lib/db";
import { formatDate, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { Plus, Star } from "lucide-react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import {
  getMyEmployeeId,
  isEmployeeRole,
  requirePageTenant,
  viaEmployee,
} from "@/lib/tenant";
import { RequestReviewButton } from "@/components/performance/RequestReviewButton";

const ratingColors: Record<string, string> = {
  OUTSTANDING: "bg-green-100 text-green-800",
  EXCEEDS_EXPECTATIONS: "bg-blue-100 text-blue-800",
  EXCEEDS: "bg-blue-100 text-blue-800",
  MEETS_EXPECTATIONS: "bg-yellow-100 text-yellow-800",
  MEETS: "bg-yellow-100 text-yellow-800",
  NEEDS_IMPROVEMENT: "bg-orange-100 text-orange-800",
  UNSATISFACTORY: "bg-red-100 text-red-800",
  AVERAGE: "bg-slate-100 text-slate-700",
};

function ratingLabel(rating: string) {
  return rating.replace(/_/g, " ");
}

export default async function PerformancePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { from, to } = params;
  const page = parsePageParam(params.page);
  const tenant = await requirePageTenant();
  const employeeView = isEmployeeRole(tenant.role);
  const myEmployeeId = employeeView ? await getMyEmployeeId() : null;

  const dr =
    from || to
      ? {
          gte: from ? new Date(from) : new Date("2000-01-01"),
          lte: to
            ? (() => {
                const d = new Date(to);
                d.setHours(23, 59, 59, 999);
                return d;
              })()
            : new Date(),
        }
      : undefined;

  const where = {
    ...viaEmployee(tenant.companyId),
    ...(dr ? { createdAt: dr } : {}),
  };

  const [reviews, total, statusGroups, scoreAgg, myReviews] = await Promise.all([
    db.performanceReview.findMany({
      where,
      select: {
        id: true,
        period: true,
        type: true,
        kpiScore: true,
        overallScore: true,
        rating: true,
        status: true,
        createdAt: true,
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
    db.performanceReview.count({ where }),
    db.performanceReview.groupBy({
      by: ["status"],
      where,
      _count: { _all: true },
    }),
    db.performanceReview.aggregate({
      where: { ...where, overallScore: { not: null } },
      _avg: { overallScore: true },
    }),
    myEmployeeId
      ? db.performanceReview.findMany({
          where: { employeeId: myEmployeeId, ...viaEmployee(tenant.companyId) },
          select: {
            id: true,
            period: true,
            type: true,
            kpiScore: true,
            behaviorScore: true,
            overallScore: true,
            rating: true,
            status: true,
            strengths: true,
            improvements: true,
            goals: true,
            reviewDate: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        })
      : Promise.resolve([]),
  ]);

  const countByStatus = Object.fromEntries(
    statusGroups.map((g) => [g.status, g._count._all])
  );
  const completed = countByStatus["COMPLETED"] ?? 0;
  const pending =
    (countByStatus["PENDING"] ?? 0) + (countByStatus["DRAFT"] ?? 0);
  const avgScore = scoreAgg._avg.overallScore ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            {employeeView ? "My Performance" : "Performance Management"}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {employeeView
              ? "Your reviews and team overview"
              : `${total} reviews${from || to ? " · filtered" : ""}`}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap items-start">
          {employeeView ? (
            <RequestReviewButton />
          ) : (
            <>
              <ExportCSVButton module="performance" from={from} to={to} />
              <Link
                href="/dashboard/performance/new"
                className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" /> New Review
              </Link>
            </>
          )}
        </div>
      </div>

      {employeeView && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
            My latest reviews
          </h2>
          {!myEmployeeId ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
              No employee profile is linked to your account. Contact HR.
            </div>
          ) : myReviews.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-8 text-center text-sm text-slate-500">
              No reviews yet. Use Request review to ask HR to schedule one.
            </div>
          ) : (
            <div className="space-y-3">
              {myReviews.map((r) => (
                <div
                  key={r.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {r.period} · {r.type}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {r.reviewDate
                          ? formatDate(r.reviewDate)
                          : formatDate(r.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                      {r.rating && (
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            ratingColors[r.rating] ?? "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {ratingLabel(r.rating)}
                        </span>
                      )}
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(r.status)}`}
                      >
                        {r.status}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-blue-50 border border-blue-100 px-3 py-2 text-center">
                      <p className="text-lg font-bold text-blue-700">
                        {r.kpiScore != null ? r.kpiScore.toFixed(1) : "—"}
                      </p>
                      <p className="text-[11px] text-blue-600">KPI</p>
                    </div>
                    <div className="rounded-xl bg-violet-50 border border-violet-100 px-3 py-2 text-center">
                      <p className="text-lg font-bold text-violet-700">
                        {r.behaviorScore != null
                          ? r.behaviorScore.toFixed(1)
                          : "—"}
                      </p>
                      <p className="text-[11px] text-violet-600">Behavior</p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-2 text-center">
                      <p className="text-lg font-bold text-emerald-700 flex items-center justify-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-emerald-500 text-emerald-500" />
                        {r.overallScore != null
                          ? r.overallScore.toFixed(1)
                          : "—"}
                      </p>
                      <p className="text-[11px] text-emerald-600">Overall</p>
                    </div>
                  </div>
                  {(r.strengths || r.improvements || r.goals) && (
                    <div className="grid md:grid-cols-3 gap-3 text-sm pt-1 border-t border-slate-100">
                      {r.strengths && (
                        <div>
                          <p className="text-[11px] font-semibold text-slate-500 uppercase mb-1">
                            Strengths
                          </p>
                          <p className="text-slate-700">{r.strengths}</p>
                        </div>
                      )}
                      {r.improvements && (
                        <div>
                          <p className="text-[11px] font-semibold text-slate-500 uppercase mb-1">
                            Improvements
                          </p>
                          <p className="text-slate-700">{r.improvements}</p>
                        </div>
                      )}
                      {r.goals && (
                        <div>
                          <p className="text-[11px] font-semibold text-slate-500 uppercase mb-1">
                            Goals
                          </p>
                          <p className="text-slate-700">{r.goals}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {!employeeView && (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-500">Date Range:</span>
            <DateRangeFilter from={from} to={to} />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <p className="text-2xl font-bold text-blue-700">{total}</p>
              <p className="text-sm text-blue-600">Total Reviews</p>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <p className="text-2xl font-bold text-green-700">{completed}</p>
              <p className="text-sm text-green-600">Completed</p>
            </div>
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
              <p className="text-2xl font-bold text-yellow-700">{pending}</p>
              <p className="text-sm text-yellow-600">Pending</p>
            </div>
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
              <p className="text-2xl font-bold text-purple-700">
                {avgScore > 0 ? avgScore.toFixed(1) : "—"}
              </p>
              <p className="text-sm text-purple-600">Avg. Score</p>
            </div>
          </div>
        </>
      )}

      {employeeView && (
        <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide pt-1">
          Team overview
        </h2>
      )}

      <ResponsiveTable>
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {(employeeView
                ? [
                    "Employee",
                    "Period",
                    "Type",
                    "KPI Score",
                    "Overall",
                    "Rating",
                    "Status",
                    "Date",
                  ]
                : [
                    "Employee",
                    "Period",
                    "Type",
                    "KPI Score",
                    "Overall",
                    "Rating",
                    "Status",
                    "Date",
                    "Actions",
                  ]
              ).map((h) => (
                <th
                  key={h}
                  className="text-left px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wide"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {reviews.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">
                    {r.employee.firstName} {r.employee.lastName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {r.employee.department.name}
                  </p>
                </td>
                <td className="px-4 py-3 text-slate-600">{r.period}</td>
                <td className="px-4 py-3">
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                    {r.type}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {r.kpiScore != null ? (
                    <div className="flex items-center gap-1">
                      <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-500 rounded-full"
                          style={{ width: `${(r.kpiScore / 5) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-600">
                        {r.kpiScore}/5
                      </span>
                    </div>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">
                  {r.overallScore ? (
                    <div className="flex items-center gap-1">
                      <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
                      <span className="text-sm font-medium">
                        {r.overallScore.toFixed(1)}
                      </span>
                    </div>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">
                  {r.rating ? (
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        ratingColors[r.rating] ?? "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {ratingLabel(r.rating)}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(r.status)}`}
                  >
                    {r.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-500 text-xs">
                  {formatDate(r.createdAt)}
                </td>
                {!employeeView && (
                  <td className="px-4 py-3">
                    <Link
                      href={`/dashboard/performance/${r.id}`}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      View
                    </Link>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {reviews.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            No performance reviews found
          </div>
        )}
      </ResponsiveTable>

      <PaginationBar
        basePath="/dashboard/performance"
        page={page}
        total={total}
        params={{ from, to }}
      />
    </div>
  );
}
