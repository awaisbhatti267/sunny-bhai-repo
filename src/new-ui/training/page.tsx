import { Suspense } from "react";
import { db } from "@/lib/db";
import { requirePageTenant, companyTenantWhere, getMyEmployeeId, isEmployeeRole, viaEmployee } from "@/lib/tenant";
import Link from "next/link";

/* ─── Status pill ─── */
function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    UPCOMING: "text-[#FFB900] bg-[#FFF8E1]",
    ONGOING:  "text-green-600 bg-green-50",
    COMPLETED:"text-blue-600 bg-blue-50",
    CANCELLED:"text-gray-500 bg-gray-100",
  };
  return (
    <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${map[status] ?? "text-gray-500 bg-gray-100"}`}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

/* ─── Main page ─── */
async function TrainingPageContent() {
  const tenant = await requirePageTenant();
  const employeeView = isEmployeeRole(tenant.role);
  const myEmployeeId = employeeView ? await getMyEmployeeId() : null;

  const [courses, enrollments] = await Promise.all([
    db.trainingCourse.findMany({
      where: companyTenantWhere(tenant.companyId),
      select: {
        id: true, title: true, category: true, mode: true,
        duration: true, status: true, instructor: true, startDate: true,
        _count: { select: { enrollments: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    myEmployeeId
      ? db.employeeTraining.findMany({
          where: { employeeId: myEmployeeId },
          select: {
            id: true, status: true, createdAt: true,
            course: { select: { id: true, title: true, startDate: true } },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  const countBy = courses.reduce((acc, c) => {
    acc[c.status] = (acc[c.status] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">Training Courses</h1>
        <p className="text-sm text-gray-400 mt-0.5">Browse courses and join the ones you want.</p>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Courses",    value: courses.length, sub: "Published This Quarter" },
          { label: "Ongoing",          value: countBy["ONGOING"]  ?? 0, sub: "In Progress Now" },
          { label: "Upcoming",         value: countBy["UPCOMING"] ?? 0, sub: "Starting Soon" },
          { label: "My Enrollments",   value: enrollments.length,       sub: "Across All Courses" },
        ].map((s) => (
          <div key={s.label} className="bg-white border border-gray-100 rounded-xl p-4">
            <p className="text-xs text-gray-400 mb-1">{s.label}</p>
            <p className="text-2xl font-bold text-gray-900">{s.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Courses + My Enrollments ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* Training Courses list */}
        <div className="lg:col-span-3 space-y-3">
          <h2 className="font-semibold text-gray-800">Training Courses</h2>
          {courses.length === 0 ? (
            <div className="bg-white border border-gray-100 rounded-xl p-8 text-center text-sm text-gray-400">
              No courses available
            </div>
          ) : (
            courses.map((course) => {
              const isEnrolled = enrollments.some((e) => e.course.id === course.id);
              return (
                <div key={course.id} className="bg-white border border-gray-100 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="text-sm font-semibold text-gray-900">{course.title}</h3>
                    <StatusPill status={course.status} />
                  </div>
                  <p className="text-xs text-gray-400 mb-3">
                    {course.category} · {course.mode} · {course.duration}h
                  </p>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-gray-500">
                      Instructor: <span className="font-medium text-gray-700">{course.instructor ?? "TBD"}</span>
                      {"  "}
                      <span className="text-gray-400">{course._count.enrollments} Enrolled</span>
                      {course.startDate && (
                        <>
                          {"  "}
                          Start: <span className="font-medium text-gray-700">
                            {new Date(course.startDate).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        </>
                      )}
                    </p>
                    {isEnrolled ? (
                      <span className="text-xs text-green-600 font-medium bg-green-50 px-3 py-1.5 rounded-xl">Enrolled ✓</span>
                    ) : (
                      <Link
                        href={`/dashboard/training/${course.id}`}
                        className="bg-[#FFB900] hover:bg-[#CC9400] text-white text-xs font-semibold px-4 py-1.5 rounded-xl transition-colors"
                      >
                        Join
                      </Link>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* My Enrollments */}
        <div className="lg:col-span-2">
          <h2 className="font-semibold text-gray-800 mb-3">My Enrollments</h2>
          <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
            {enrollments.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No enrollments yet</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-xs font-medium text-gray-400 px-4 py-3">Course</th>
                    <th className="text-left text-xs font-medium text-gray-400 px-4 py-3">Start</th>
                    <th className="text-left text-xs font-medium text-gray-400 px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {enrollments.map((e) => (
                    <tr key={e.id} className="hover:bg-gray-50/50">
                      <td className="px-4 py-3 font-medium text-gray-800 text-xs">{e.course.title}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">
                        {e.course.startDate
                          ? new Date(e.course.startDate).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={e.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NewTrainingPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <TrainingPageContent />
    </Suspense>
  );
}
