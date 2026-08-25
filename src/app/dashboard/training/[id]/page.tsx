import { db } from "@/lib/db";
import { formatDate, formatCurrency, getStatusColor } from "@/lib/utils";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, BookOpen, Users, Clock, Star } from "lucide-react";
import { TrainingEnrollForm } from "@/components/training/TrainingEnrollForm";
import { EnrollmentActions } from "@/components/training/EnrollmentActions";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";
import {
  requirePageTenant,
  companyTenantWhere,
  employeeTenantWhere,
  getMyEmployeeId,
  isEmployeeRole,
} from "@/lib/tenant";

export default async function TrainingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenant = await requirePageTenant();
  const employeeView = isEmployeeRole(tenant.role);
  const myEmployeeId = employeeView ? await getMyEmployeeId() : null;

  const [course, employees] = await Promise.all([
    db.trainingCourse.findFirst({
      where: { id, ...companyTenantWhere(tenant.companyId) },
      include: {
        enrollments: {
          include: { employee: { include: { department: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    employeeView
      ? Promise.resolve([])
      : db.employee.findMany({
          where: { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
          select: { id: true, firstName: true, lastName: true, empCode: true },
          orderBy: { firstName: "asc" },
        }),
  ]);

  if (!course) notFound();

  const enrolledEmpIds = new Set(course.enrollments.map((e) => e.employeeId));
  const availableEmployees = employees.filter((e) => !enrolledEmpIds.has(e.id));
  const alreadyJoined =
    !!myEmployeeId && enrolledEmpIds.has(myEmployeeId);
  const myEnrollment = myEmployeeId
    ? course.enrollments.find((e) => e.employeeId === myEmployeeId)
    : null;

  const completed = course.enrollments.filter((e) => e.status === "COMPLETED")
    .length;
  const scored = course.enrollments.filter((e) => e.score != null);
  const avgScore =
    scored.reduce((s, e) => s + (e.score ?? 0), 0) / (scored.length || 1);

  const showEnrollments = employeeView
    ? course.enrollments.filter((e) => e.employeeId === myEmployeeId)
    : course.enrollments;

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/training"
          className="p-2 hover:bg-slate-100 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500" />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-800">{course.title}</h1>
          <p className="text-sm text-slate-500">
            {course.category} · {course.mode}
          </p>
        </div>
        <span
          className={`text-sm px-3 py-1 rounded-full font-semibold ${getStatusColor(course.status)}`}
        >
          {course.status}
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 mb-4">
          {[
            { icon: Clock, label: "Duration", value: `${course.duration}h` },
            {
              icon: Users,
              label: "Enrolled",
              value: `${course.enrollments.length}${course.maxCapacity ? ` / ${course.maxCapacity}` : ""}`,
            },
            {
              icon: BookOpen,
              label: "Start",
              value: course.startDate ? formatDate(course.startDate) : "TBD",
            },
            {
              icon: Star,
              label: "Avg Score",
              value: scored.length > 0 ? `${avgScore.toFixed(1)}%` : "—",
            },
          ].map((i) => (
            <div key={i.label} className="flex items-start gap-2.5">
              <div className="w-8 h-8 bg-slate-50 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                <i.icon className="w-4 h-4 text-slate-500" />
              </div>
              <div>
                <p className="text-xs text-slate-500">{i.label}</p>
                <p className="text-sm font-semibold text-slate-800">{i.value}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Instructor</p>
            <p className="text-sm font-medium text-slate-800">
              {course.instructor ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Cost</p>
            <p className="text-sm font-medium text-slate-800">
              {course.cost ? formatCurrency(course.cost) : "Free"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Completed</p>
            <p className="text-sm font-medium text-slate-800">
              {completed} employees
            </p>
          </div>
        </div>
        {course.description && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
              Description
            </p>
            <p className="text-sm text-slate-700">{course.description}</p>
          </div>
        )}
      </div>

      {employeeView ? (
        alreadyJoined ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-4 text-sm text-emerald-800">
            You are enrolled
            {myEnrollment ? (
              <>
                {" "}
                · status{" "}
                <span className="font-semibold">{myEnrollment.status}</span>
              </>
            ) : null}
            .
          </div>
        ) : (
          <TrainingEnrollForm
            courseId={course.id}
            employees={[]}
            selfEnroll
            selfEmployeeId={myEmployeeId ?? undefined}
          />
        )
      ) : (
        availableEmployees.length > 0 && (
          <TrainingEnrollForm
            courseId={course.id}
            employees={availableEmployees}
          />
        )
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-800">
            {employeeView
              ? "My enrollment"
              : `Enrolled Employees (${course.enrollments.length})`}
          </h3>
        </div>
        {showEnrollments.length === 0 ? (
          <p className="text-center py-10 text-slate-400 text-sm">
            {employeeView ? "You have not joined yet" : "No one enrolled yet"}
          </p>
        ) : (
          <ResponsiveTable className="border-0 rounded-none">
            <table className="w-full text-sm min-w-[720px]">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  {(employeeView
                    ? ["Status", "Score", "Completed"]
                    : [
                        "Employee",
                        "Department",
                        "Status",
                        "Score",
                        "Completed",
                        "Actions",
                      ]
                  ).map((h) => (
                    <th
                      key={h}
                      className="text-left px-4 py-2.5 text-xs font-semibold text-slate-600 uppercase tracking-wide"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {showEnrollments.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    {!employeeView && (
                      <>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-800">
                            {e.employee.firstName} {e.employee.lastName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {e.employee.empCode}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {e.employee.department.name}
                        </td>
                      </>
                    )}
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${getStatusColor(e.status)}`}
                      >
                        {e.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {e.score != null ? `${e.score}%` : "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {e.completedAt ? formatDate(e.completedAt) : "—"}
                    </td>
                    {!employeeView && (
                      <td className="px-4 py-3">
                        <EnrollmentActions
                          enrollment={{
                            id: e.id,
                            status: e.status,
                            score: e.score,
                            certificate: e.certificate,
                          }}
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        )}
      </div>
    </div>
  );
}
