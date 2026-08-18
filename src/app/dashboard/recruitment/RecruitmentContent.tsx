import { db } from "@/lib/db";
import { formatDate, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { Plus, Briefcase, Users, CheckCircle } from "lucide-react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { requirePageTenant } from "@/lib/tenant";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";

export async function RecruitmentContent({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { from, to } = params;
  const page = parsePageParam(params.page);
  const tenant = await requirePageTenant();

  const jobTenantWhere = {
    OR: [
      { companyId: tenant.companyId },
      { department: { companyId: tenant.companyId } },
    ],
  };

  const dr = from || to ? {
    gte: from ? new Date(from) : new Date("2000-01-01"),
    lte: to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : new Date(),
  } : undefined;

  const jobsWhere = {
    ...jobTenantWhere,
    ...(dr ? { createdAt: dr } : {}),
  };
  const appsWhere = {
    jobPosting: jobTenantWhere,
    ...(dr ? { appliedAt: dr } : {}),
  };

  // Trimmed: drop separate OPEN count — derive from groupBy
  const [jobPostings, jobsTotal, applications, jobStatusGroups, appStatusGroups] =
    await Promise.all([
      db.jobPosting.findMany({
        where: jobsWhere,
        select: {
          id: true,
          title: true,
          location: true,
          type: true,
          status: true,
          deadline: true,
          department: { select: { name: true } },
          _count: { select: { applications: true } },
        },
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip: pageSkip(page),
      }),
      db.jobPosting.count({ where: jobsWhere }),
      db.application.findMany({
        where: appsWhere,
        select: {
          id: true,
          candidateName: true,
          candidateEmail: true,
          appliedAt: true,
          status: true,
          jobPosting: { select: { title: true } },
        },
        orderBy: { appliedAt: "desc" },
        take: PAGE_SIZE,
      }),
      db.jobPosting.groupBy({
        by: ["status"],
        where: jobsWhere,
        _count: { _all: true },
      }),
      db.application.groupBy({
        by: ["status"],
        where: appsWhere,
        _count: { _all: true },
      }),
    ]);

  const open =
    jobStatusGroups.find((g) => g.status === "OPEN")?._count._all ?? 0;
  const totalApps = appStatusGroups.reduce((sum, g) => sum + g._count._all, 0);
  const hired =
    appStatusGroups.find((g) => g.status === "HIRED")?._count._all ?? 0;

  const filterParams = { from, to };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Recruitment Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">Manage job postings, candidates, and hiring pipeline</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <ExportCSVButton module="recruitment" from={from} to={to} />
          <Link href="/dashboard/recruitment/new"
            className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> Post Job
          </Link>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Date Range:</span>
        <DateRangeFilter from={from} to={to} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center gap-3">
          <Briefcase className="w-8 h-8 text-blue-600" />
          <div>
            <p className="text-2xl font-bold text-blue-700">{open}</p>
            <p className="text-sm text-blue-600">Open Positions</p>
          </div>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 flex items-center gap-3">
          <Users className="w-8 h-8 text-purple-600" />
          <div>
            <p className="text-2xl font-bold text-purple-700">{totalApps}</p>
            <p className="text-sm text-purple-600">Total Applications</p>
          </div>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
          <CheckCircle className="w-8 h-8 text-green-600" />
          <div>
            <p className="text-2xl font-bold text-green-700">{hired}</p>
            <p className="text-sm text-green-600">Hired</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Job Postings ({jobsTotal})</h2>
          <div className="space-y-3">
            {jobPostings.map((job) => (
              <div key={job.id} className="bg-white border border-slate-200 rounded-xl p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-800">{job.title}</h3>
                    <p className="text-sm text-slate-500 mt-0.5">{job.department.name} · {job.location}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(job.status)}`}>{job.status}</span>
                </div>
                <div className="flex items-center gap-4 mt-3 text-xs text-slate-500">
                  <span>{job.type.replace(/_/g, " ")}</span>
                  <span>{job._count.applications} applicants</span>
                  <span>Deadline: {formatDate(job.deadline)}</span>
                </div>
                <div className="flex gap-2 mt-3">
                  <Link href={`/dashboard/recruitment/${job.id}`} className="text-xs text-blue-600 hover:underline">View Applications</Link>
                </div>
              </div>
            ))}
            {jobPostings.length === 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
                No job postings for this period
              </div>
            )}
          </div>
          <div className="mt-3">
            <PaginationBar
              basePath="/dashboard/recruitment"
              page={page}
              total={jobsTotal}
              params={filterParams}
            />
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-slate-700 mb-3">
            Recent Applications ({applications.length}{totalApps > applications.length ? ` of ${totalApps}` : ""})
          </h2>
          <ResponsiveTable>
            <table className="w-full text-sm min-w-[720px]">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {["Candidate", "Position", "Applied", "Status"].map(h => (
                    <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-slate-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{app.candidateName}</p>
                      <p className="text-xs text-slate-500">{app.candidateEmail}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs">{app.jobPosting.title}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{formatDate(app.appliedAt)}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(app.status)}`}>{app.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {applications.length === 0 && (
              <p className="text-center py-8 text-slate-500 text-sm">No applications for this period</p>
            )}
          </ResponsiveTable>
        </div>
      </div>
    </div>
  );
}
