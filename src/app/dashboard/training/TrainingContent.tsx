import { db } from "@/lib/db";
import { formatDate, getStatusColor } from "@/lib/utils";
import Link from "next/link";
import { Plus, BookOpen, Users, Clock } from "lucide-react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { PaginationBar, PAGE_SIZE, parsePageParam, pageSkip } from "@/components/shared/PaginationBar";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import {
  requirePageTenant,
  viaEmployee,
  companyTenantWhere,
  getMyEmployeeId,
  isEmployeeRole,
} from "@/lib/tenant";

export async function TrainingContent({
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

  const dr = from || to ? {
    gte: from ? new Date(from) : new Date("2000-01-01"),
    lte: to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : new Date(),
  } : undefined;

  const coursesWhere = {
    ...companyTenantWhere(tenant.companyId),
    ...(dr ? { createdAt: dr } : {}),
  };
  const enrollWhere = {
    ...viaEmployee(tenant.companyId),
    ...(employeeView && myEmployeeId ? { employeeId: myEmployeeId } : {}),
    ...(dr ? { createdAt: dr } : {}),
  };

  const [courses, coursesTotal, enrollments, statusCounts, enrollStatusGroups] =
    await Promise.all([
      db.trainingCourse.findMany({
        where: coursesWhere,
        select: {
          id: true,
          title: true,
          category: true,
          mode: true,
          duration: true,
          status: true,
          instructor: true,
          startDate: true,
          _count: { select: { enrollments: true } },
        },
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip: pageSkip(page),
      }),
      db.trainingCourse.count({ where: coursesWhere }),
      db.employeeTraining.findMany({
        where: enrollWhere,
        select: {
          id: true,
          status: true,
          createdAt: true,
          employee: {
            select: {
              firstName: true,
              lastName: true,
              department: { select: { name: true } },
            },
          },
          course: { select: { title: true } },
        },
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
      }),
      db.trainingCourse.groupBy({
        by: ["status"],
        where: coursesWhere,
        _count: { _all: true },
      }),
      db.employeeTraining.groupBy({
        by: ["status"],
        where: enrollWhere,
        _count: { _all: true },
      }),
    ]);

  const countBy = Object.fromEntries(
    statusCounts.map((s) => [s.status, s._count._all])
  );
  const ongoing = countBy.ONGOING ?? 0;
  const upcoming = countBy.UPCOMING ?? 0;
  const totalEnrollments = enrollStatusGroups.reduce(
    (sum, g) => sum + g._count._all,
    0
  );

  const filterParams = { from, to };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            {employeeView ? "Training Courses" : "Training Management"}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {employeeView
              ? "Browse courses and join the ones you want"
              : "Plan and track employee learning initiatives"}
          </p>
        </div>
        {!employeeView && (
          <div className="flex gap-2 flex-wrap">
            <ExportCSVButton module="training" from={from} to={to} />
            <Link
              href="/dashboard/training/new"
              className="flex items-center gap-1.5 text-sm bg-blue-600 text-white rounded-xl px-3 py-2 hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" /> Add Course
            </Link>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-500">Date Range:</span>
        <DateRangeFilter from={from} to={to} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Courses", value: coursesTotal, icon: BookOpen, cls: "bg-blue-50 border-blue-200 text-blue-700" },
          { label: "Ongoing", value: ongoing, icon: Clock, cls: "bg-green-50 border-green-200 text-green-700" },
          { label: "Upcoming", value: upcoming, icon: BookOpen, cls: "bg-yellow-50 border-yellow-200 text-yellow-700" },
          { label: "Total Enrollments", value: totalEnrollments, icon: Users, cls: "bg-purple-50 border-purple-200 text-purple-700" },
        ].map(s => (
          <div key={s.label} className={`border rounded-xl p-4 ${s.cls}`}>
            <s.icon className="w-5 h-5 mb-2 opacity-70" />
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-sm mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Training Courses ({coursesTotal})</h2>
          <div className="space-y-3">
            {courses.map(course => (
              <div key={course.id} className="bg-white border border-slate-200 rounded-xl p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold text-slate-800">{course.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{course.category} · {course.mode} · {course.duration}h</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(course.status)}`}>{course.status}</span>
                </div>
                <div className="flex items-center gap-4 mt-3 text-xs text-slate-500">
                  {course.instructor && <span>Instructor: {course.instructor}</span>}
                  <span>{course._count.enrollments} enrolled</span>
                  {course.startDate && <span>Start: {formatDate(course.startDate)}</span>}
                  <Link
                    href={`/dashboard/training/${course.id}`}
                    className="ml-auto text-blue-600 hover:underline font-medium"
                  >
                    {employeeView ? "Join" : "Manage →"}
                  </Link>
                </div>
              </div>
            ))}
            {courses.length === 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
                No courses for this period
              </div>
            )}
          </div>
          <div className="mt-3">
            <PaginationBar
              basePath="/dashboard/training"
              page={page}
              total={coursesTotal}
              params={filterParams}
            />
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-slate-700 mb-3">
            {employeeView ? "My Enrollments" : "Recent Enrollments"} (
            {enrollments.length}
            {!employeeView && totalEnrollments > enrollments.length
              ? ` of ${totalEnrollments}`
              : ""}
            )
          </h2>
          <ResponsiveTable>
            <table className="w-full text-sm min-w-[720px]">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {["Employee", "Course", "Enrolled", "Status"].map(h => (
                    <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-slate-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrollments.map(e => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{e.employee.firstName} {e.employee.lastName}</p>
                      <p className="text-xs text-slate-500">{e.employee.department.name}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs">{e.course.title}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{formatDate(e.createdAt)}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(e.status)}`}>{e.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {enrollments.length === 0 && (
              <p className="text-center py-8 text-slate-500 text-sm">No enrollments for this period</p>
            )}
          </ResponsiveTable>
        </div>
      </div>
    </div>
  );
}
