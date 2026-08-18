import { formatCurrency } from "@/lib/utils";
import { BarChart3, Users, TrendingUp, DollarSign, Calendar, FileText, Plane, Scissors, Star, BookOpen, Briefcase, Bell } from "lucide-react";
import { DateRangeFilter } from "@/components/shared/DateRangeFilter";
import { ExportCSVButton } from "@/components/shared/ExportCSVButton";
import { ReportsExportMenu } from "@/components/reports/ReportsExportMenu";
import { getTenant } from "@/lib/tenant";
import { getCachedReports } from "@/lib/reports-data";
import { redirect } from "next/navigation";
import { ResponsiveTable } from "@/components/shared/ResponsiveTable";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const { from, to } = params;
  const tenant = await getTenant();
  if (!tenant?.companyId) redirect("/login");

  const data = await getCachedReports(tenant.companyId, from, to);
  const {
    totalEmployees,
    deptBreakdown,
    statusBreakdown,
    typeBreakdown,
    payrollSummary,
    leaveStats,
    attendanceSummary,
    expenseSummary,
    travelSummary,
    taskSummary,
    performanceSummary,
    trainingSummary,
    separationSummary,
    letterSummary,
    alertSummary,
    recruitmentSummary,
    recentJoiners,
    departments,
  } = data;

  const deptMap = Object.fromEntries(departments.map(d => [d.id, d.name]));

  const deptWithNames = deptBreakdown
    .map(d => ({ name: deptMap[d.departmentId] ?? "Unknown", count: d._count }))
    .sort((a, b) => b.count - a.count);
  const maxDeptCount = Math.max(...deptWithNames.map(d => d.count), 1);

  const totalLeave = leaveStats.reduce((s, l) => s + l._count, 0);
  const totalAttendance = attendanceSummary.reduce((s, a) => s + a._count, 0);
  const totalTasks = taskSummary.reduce((s, t) => s + t._count, 0);

  const dateLabel = from && to ? `${from} to ${to}` : from ? `From ${from}` : to ? `To ${to}` : "All Time";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Reports & Analytics</h1>
          <p className="text-sm text-slate-500 mt-0.5">Workforce insights · {dateLabel}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <ReportsExportMenu from={from} to={to} />
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-slate-700">Filter All Reports by Date Range:</span>
          <DateRangeFilter from={from} to={to} />
        </div>
        {(from || to) && (
          <p className="text-xs text-blue-600 mt-2">
            Showing data for: <strong>{dateLabel}</strong> — all stats, tables, and exports below are filtered.
          </p>
        )}
      </div>

      {/* Module Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Employees (Joined)", value: totalEmployees, icon: Users, color: "text-blue-600", bg: "bg-blue-50 border-blue-200" },
          { label: "Payroll Net Pay", value: formatCurrency(payrollSummary._sum.netPay ?? 0), icon: DollarSign, color: "text-green-600", bg: "bg-green-50 border-green-200" },
          { label: "Leave Requests", value: totalLeave, icon: Calendar, color: "text-orange-600", bg: "bg-orange-50 border-orange-200" },
          { label: "Attendance Records", value: totalAttendance, icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-50 border-purple-200" },
        ].map(kpi => (
          <div key={kpi.label} className={`border rounded-xl p-5 ${kpi.bg}`}>
            <kpi.icon className={`w-6 h-6 mb-2 ${kpi.color}`} />
            <p className={`text-2xl font-bold ${kpi.color}`}>{kpi.value}</p>
            <p className="text-sm text-slate-500 mt-0.5">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Secondary Module Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
        {[
          { label: "Expense Claims", value: expenseSummary._count, icon: DollarSign, amount: expenseSummary._sum.amount, href: "/dashboard/expense" },
          { label: "Travel Requests", value: travelSummary, icon: Plane, href: "/dashboard/travel" },
          { label: "Tasks", value: totalTasks, icon: BarChart3, href: "/dashboard/tasks" },
          { label: "Training Enrollments", value: trainingSummary, icon: BookOpen, href: "/dashboard/training" },
          { label: "Separations", value: separationSummary, icon: Scissors, href: "/dashboard/separation" },
          { label: "HR Letters", value: letterSummary, icon: FileText, href: "/dashboard/hr-letters" },
          { label: "Alerts", value: alertSummary, icon: Bell, href: "/dashboard/alerts" },
          { label: "Job Applications", value: recruitmentSummary, icon: Briefcase, href: "/dashboard/recruitment" },
          { label: "Avg Perf Score", value: performanceSummary._avg.overallScore?.toFixed(1) ?? "—", icon: Star, href: "/dashboard/performance" },
        ].map(item => (
          <a key={item.label} href={item.href}
            className="bg-white border border-slate-200 rounded-xl p-4 hover:shadow-sm transition-shadow cursor-pointer">
            <item.icon className="w-4 h-4 text-slate-400 mb-2" />
            <p className="text-xl font-bold text-slate-800">{item.value}</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-tight">{item.label}</p>
            {"amount" in item && item.amount != null && (
              <p className="text-xs text-blue-600 mt-1">{formatCurrency(item.amount as number)}</p>
            )}
          </a>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Department Distribution */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-800">Headcount by Department</h3>
            <ExportCSVButton module="employees" from={from} to={to} label="Export" />
          </div>
          <div className="space-y-3">
            {deptWithNames.map(d => (
              <div key={d.name} className="flex items-center gap-3">
                <span className="text-sm text-slate-600 w-40 truncate">{d.name}</span>
                <div className="flex-1 h-5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-all"
                    style={{ width: `${(d.count / maxDeptCount) * 100}%` }}
                  />
                </div>
                <span className="text-sm font-semibold text-slate-700 w-6 text-right">{d.count}</span>
              </div>
            ))}
            {deptWithNames.length === 0 && <p className="text-slate-500 text-sm">No data available</p>}
          </div>
        </div>

        {/* Leave Request Summary */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-800">Leave Requests by Status</h3>
            <ExportCSVButton module="leave" from={from} to={to} label="Export" />
          </div>
          <div className="space-y-3">
            {leaveStats.length === 0 && <p className="text-slate-500 text-sm">No leave data for this period</p>}
            {leaveStats.map(l => {
              const leaveColors: Record<string, string> = {
                PENDING: "bg-yellow-500", APPROVED: "bg-green-500",
                REJECTED: "bg-red-500", CANCELLED: "bg-gray-400",
              };
              const pct = totalLeave > 0 ? (l._count / totalLeave) * 100 : 0;
              return (
                <div key={l.status} className="flex items-center gap-3">
                  <span className="text-sm text-slate-600 w-24">{l.status}</span>
                  <div className="flex-1 h-4 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${leaveColors[l.status] ?? "bg-slate-500"} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-sm font-semibold text-slate-700 w-8 text-right">{l._count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Attendance Summary */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-800">Attendance by Status</h3>
            <ExportCSVButton module="attendance" from={from} to={to} label="Export" />
          </div>
          <div className="space-y-3">
            {attendanceSummary.length === 0 && <p className="text-slate-500 text-sm">No attendance data for this period</p>}
            {attendanceSummary.map(a => {
              const colors: Record<string, string> = {
                PRESENT: "bg-green-500", ABSENT: "bg-red-500",
                LATE: "bg-yellow-500", WORK_FROM_HOME: "bg-blue-500", HALF_DAY: "bg-orange-500",
              };
              const pct = totalAttendance > 0 ? (a._count / totalAttendance) * 100 : 0;
              return (
                <div key={a.status} className="flex items-center gap-3">
                  <span className="text-sm text-slate-600 w-36">{a.status.replace(/_/g, " ")}</span>
                  <div className="flex-1 h-4 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${colors[a.status] ?? "bg-slate-500"} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-sm font-semibold text-slate-700 w-8 text-right">{a._count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Task Summary */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-800">Tasks by Status</h3>
            <ExportCSVButton module="tasks" from={from} to={to} label="Export" />
          </div>
          <div className="space-y-3">
            {taskSummary.length === 0 && <p className="text-slate-500 text-sm">No tasks for this period</p>}
            {taskSummary.map(t => {
              const colors: Record<string, string> = {
                TODO: "bg-slate-400", IN_PROGRESS: "bg-blue-500",
                REVIEW: "bg-purple-500", DONE: "bg-green-500", CANCELLED: "bg-gray-300",
              };
              const pct = totalTasks > 0 ? (t._count / totalTasks) * 100 : 0;
              return (
                <div key={t.status} className="flex items-center gap-3">
                  <span className="text-sm text-slate-600 w-32">{t.status.replace(/_/g, " ")}</span>
                  <div className="flex-1 h-4 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${colors[t.status] ?? "bg-slate-500"} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-sm font-semibold text-slate-700 w-8 text-right">{t._count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Employment Type */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-semibold text-slate-800 mb-4">Employment Type Breakdown</h3>
          <div className="grid grid-cols-2 gap-3">
            {typeBreakdown.map(t => (
              <div key={t.employmentType} className="bg-slate-50 rounded-lg p-3 text-center">
                <p className="text-xl font-bold text-slate-800">{t._count}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t.employmentType.replace(/_/g, " ")}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Employment Status */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-semibold text-slate-800 mb-4">Employment Status</h3>
          <div className="space-y-3">
            {statusBreakdown.map(s => {
              const allEmp = statusBreakdown.reduce((sum, x) => sum + x._count, 0);
              const pct = allEmp > 0 ? (s._count / allEmp) * 100 : 0;
              const colors: Record<string, string> = {
                ACTIVE: "bg-green-500", INACTIVE: "bg-gray-400",
                ON_LEAVE: "bg-yellow-500", TERMINATED: "bg-red-500",
              };
              return (
                <div key={s.status} className="flex items-center gap-3">
                  <span className="text-sm text-slate-600 w-32">{s.status}</span>
                  <div className="flex-1 h-5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${colors[s.status] ?? "bg-slate-500"} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-sm font-semibold text-slate-700 w-20 text-right">{s._count} ({pct.toFixed(0)}%)</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Joiners */}
      {recentJoiners.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-800">
              {from || to ? "Employees Joined in Period" : "Recent Joiners"} ({recentJoiners.length})
            </h3>
            <ExportCSVButton module="employees" from={from} to={to} label="Export Employees" />
          </div>
          <ResponsiveTable className="border-0 rounded-none">
            <table className="w-full text-sm min-w-[720px]">
              <thead className="bg-slate-50">
                <tr>
                  {["Emp Code", "Name", "Department", "Position", "Joining Date"].map(h => (
                    <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-slate-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentJoiners.map(emp => (
                  <tr key={emp.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{emp.empCode}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{emp.firstName} {emp.lastName}</td>
                    <td className="px-4 py-2.5 text-slate-600">{emp.department.name}</td>
                    <td className="px-4 py-2.5 text-slate-600">{emp.position.title}</td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {new Date(emp.joiningDate).toLocaleDateString("en-PK", { year: "numeric", month: "short", day: "numeric" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        </div>
      )}

      {/* All Module Export Panel */}
      <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl p-6 text-white">
        <h3 className="font-semibold text-lg mb-1">Export All Reports</h3>
        <p className="text-slate-400 text-sm mb-5">
          Download CSV exports for any module{from || to ? ` · filtered: ${dateLabel}` : " · all time data"}
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { module: "attendance", label: "Attendance", icon: "📅" },
            { module: "leave", label: "Leave", icon: "🌴" },
            { module: "payroll", label: "Payroll", icon: "💰" },
            { module: "employees", label: "Employees", icon: "👥" },
            { module: "tasks", label: "Tasks", icon: "✅" },
            { module: "recruitment", label: "Recruitment", icon: "🎯" },
            { module: "training", label: "Training", icon: "📚" },
            { module: "performance", label: "Performance", icon: "⭐" },
            { module: "expense", label: "Expenses", icon: "🧾" },
            { module: "travel", label: "Travel", icon: "✈️" },
            { module: "separation", label: "Separations", icon: "🚪" },
            { module: "hr-letters", label: "HR Letters", icon: "📝" },
          ].map(({ module, label, icon }) => (
            <ExportCSVButton
              key={module}
              module={module}
              from={from}
              to={to}
              label={`${icon} ${label}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
