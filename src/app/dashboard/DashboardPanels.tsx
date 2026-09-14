import { db } from "@/lib/db";
import { formatCurrency } from "@/lib/utils";
import { getCachedDashStats } from "@/lib/dashboard-cache";
import {
  companyTenantWhere,
  employeeTenantWhere,
  getMyEmployeeId,
  getTenant,
  viaEmployee,
} from "@/lib/tenant";
import { HR_ROLES } from "@/lib/rbac";
import {
  Users,
  Clock,
  Calendar,
  DollarSign,
  UserPlus,
  HelpCircle,
  CheckSquare,
  ArrowRight,
  AlertCircle,
  Briefcase,
  NotebookPen,
  Bell,
  UserRound,
  FileText,
  ClipboardList,
  Plane,
} from "lucide-react";
import Link from "next/link";
import { UpcomingEventsList } from "@/components/dashboard/UpcomingEventsList";

const alertTypeEmoji: Record<string, string> = {
  EVENT: "📅",
  CUSTOM: "📢",
  BIRTHDAY: "🎂",
  ANNIVERSARY: "🎉",
  PROBATION_END: "⏰",
  CONTRACT_END: "📋",
  LEAVE_BALANCE: "📅",
  DOCUMENT_EXPIRY: "🗂️",
};

/** Critical path: cached counts (60s) — warm navigations skip Japan RTT fan-out. */
export async function DashboardStats({
  companyId,
  employeeView = false,
  employeeId = null,
}: {
  companyId: string | null;
  employeeView?: boolean;
  employeeId?: string | null;
}) {
  const empty = {
    totalEmployees: 0,
    pendingLeaves: 0,
    openTickets: 0,
    openJobs: 0,
    todayAttendance: 0,
    pendingTasks: 0,
    expensePending: 0,
    profilePending: 0,
    payslipPending: 0,
    regularizationPending: 0,
    travelPending: 0,
    payroll: 0,
    attendanceRate: 0,
  };
  const s = companyId
    ? await getCachedDashStats(companyId, employeeView ? employeeId : null)
    : empty;

  const jobsHref = employeeView ? "/careers" : "/dashboard/recruitment";

  const statCards = employeeView
    ? [
        {
          label: "My Leave Hub",
          value: s.pendingLeaves,
          icon: Calendar,
          color: "bg-yellow-500",
          href: "/dashboard/leave",
        },
        {
          label: "Open Tickets",
          value: s.openTickets,
          icon: HelpCircle,
          color: "bg-red-500",
          href: "/dashboard/helpdesk",
        },
        {
          label: "Open Positions",
          value: s.openJobs,
          icon: UserPlus,
          color: "bg-purple-500",
          href: jobsHref,
        },
        {
          label: "Pending Tasks",
          value: s.pendingTasks,
          icon: CheckSquare,
          color: "bg-cyan-500",
          href: "/dashboard/tasks",
        },
      ]
    : [
        {
          label: "Total Employees",
          value: s.totalEmployees,
          icon: Users,
          color: "bg-blue-500",
          href: "/dashboard/employees",
        },
        {
          label: "Active Today",
          value: s.todayAttendance,
          icon: Clock,
          color: "bg-green-500",
          href: "/dashboard/attendance",
        },
        {
          label: "Pending Leaves",
          value: s.pendingLeaves,
          icon: Calendar,
          color: "bg-yellow-500",
          href: "/dashboard/leave?status=PENDING",
        },
        {
          label: "Profile Requests",
          value: s.profilePending,
          icon: UserRound,
          color: "bg-sky-500",
          href: "/dashboard/settings/profile-requests",
        },
        {
          label: "Payslip Requests",
          value: s.payslipPending,
          icon: FileText,
          color: "bg-indigo-500",
          href: "/dashboard/payroll/payslip-requests",
        },
        {
          label: "Attendance Fixes",
          value: s.regularizationPending,
          icon: ClipboardList,
          color: "bg-teal-500",
          href: "/dashboard/attendance/regularization",
        },
        {
          label: "Open Tickets",
          value: s.openTickets,
          icon: HelpCircle,
          color: "bg-red-500",
          href: "/dashboard/helpdesk",
        },
        {
          label: "Open Positions",
          value: s.openJobs,
          icon: UserPlus,
          color: "bg-purple-500",
          href: jobsHref,
        },
      ];

  const pendingItems = employeeView
    ? [
        {
          label: "My Leave",
          count: s.pendingLeaves,
          href: "/dashboard/leave",
          color: "text-yellow-600",
          bg: "bg-yellow-50",
          icon: Calendar,
        },
        {
          label: "My Expenses",
          count: s.expensePending,
          href: "/dashboard/expense",
          color: "text-orange-600",
          bg: "bg-orange-50",
          icon: DollarSign,
        },
        {
          label: "Open Tickets",
          count: s.openTickets,
          href: "/dashboard/helpdesk",
          color: "text-red-600",
          bg: "bg-red-50",
          icon: AlertCircle,
        },
        {
          label: "My Tasks",
          count: s.pendingTasks,
          href: "/dashboard/tasks",
          color: "text-cyan-600",
          bg: "bg-cyan-50",
          icon: CheckSquare,
        },
        {
          label: "Open Jobs",
          count: s.openJobs,
          href: "/careers",
          color: "text-purple-600",
          bg: "bg-purple-50",
          icon: Briefcase,
        },
      ]
    : [
        {
          label: "Leave Approvals",
          count: s.pendingLeaves,
          href: "/dashboard/leave?status=PENDING",
          color: "text-yellow-600",
          bg: "bg-yellow-50",
          icon: Calendar,
        },
        {
          label: "Profile Requests",
          count: s.profilePending,
          href: "/dashboard/settings/profile-requests",
          color: "text-sky-600",
          bg: "bg-sky-50",
          icon: UserRound,
        },
        {
          label: "Payslip Requests",
          count: s.payslipPending,
          href: "/dashboard/payroll/payslip-requests",
          color: "text-indigo-600",
          bg: "bg-indigo-50",
          icon: FileText,
        },
        {
          label: "Attendance Fixes",
          count: s.regularizationPending,
          href: "/dashboard/attendance/regularization",
          color: "text-teal-600",
          bg: "bg-teal-50",
          icon: ClipboardList,
        },
        {
          label: "Expense Claims",
          count: s.expensePending,
          href: "/dashboard/expense",
          color: "text-orange-600",
          bg: "bg-orange-50",
          icon: DollarSign,
        },
        {
          label: "Travel Requests",
          count: s.travelPending,
          href: "/dashboard/travel",
          color: "text-violet-600",
          bg: "bg-violet-50",
          icon: Plane,
        },
        {
          label: "Open Tickets",
          count: s.openTickets,
          href: "/dashboard/helpdesk",
          color: "text-red-600",
          bg: "bg-red-50",
          icon: AlertCircle,
        },
      ];

  const payroll = s.payroll;
  const attendanceRate = s.attendanceRate;

  return (
    <div className="space-y-4">
      <div className="bg-white/10 border border-white/10 rounded-xl p-4 flex flex-wrap gap-6 justify-center md:justify-end bg-gradient-to-r from-slate-900 via-blue-900 to-blue-800 text-white">
        <div className="text-center">
          <p className="text-3xl font-bold">{attendanceRate}%</p>
          <p className="text-xs text-blue-300">Attendance Rate</p>
        </div>
        {!employeeView && (
          <>
            <div className="w-px h-10 bg-white/20 hidden sm:block" />
            <div className="text-center">
              <p className="text-3xl font-bold text-green-300">
                {formatCurrency(payroll)}
              </p>
              <p className="text-xs text-blue-300">Payroll This Month</p>
            </div>
          </>
        )}
      </div>

      <div
        className={`grid grid-cols-2 md:grid-cols-3 gap-4 ${
          employeeView ? "lg:grid-cols-4" : "lg:grid-cols-4"
        }`}
      >
        {statCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition-all group hover:border-blue-200 relative"
          >
            {card.value > 0 &&
              (card.label.includes("Pending") ||
                card.label.includes("Requests") ||
                card.label.includes("Fixes") ||
                card.label.includes("Tickets")) && (
                <span className="absolute top-2 right-2 min-w-[1.25rem] h-5 px-1 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                  {card.value > 99 ? "99+" : card.value}
                </span>
              )}
            <div
              className={`w-10 h-10 ${card.color} rounded-lg flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}
            >
              <card.icon className="w-5 h-5 text-white" />
            </div>
            <p className="text-2xl font-bold text-slate-800">{card.value}</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-tight">
              {card.label}
            </p>
          </Link>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800 text-sm">Pending Actions</h3>
        </div>
        <div
          className={`divide-y divide-slate-100 md:grid md:divide-y-0 md:divide-x ${
            employeeView ? "md:grid-cols-5" : "md:grid-cols-3 lg:grid-cols-4"
          }`}
        >
          {pendingItems.map((item) => (
            <Link
              href={item.href}
              key={item.label}
              className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors"
            >
              <div
                className={`w-8 h-8 ${item.bg} rounded-lg flex items-center justify-center flex-shrink-0 relative`}
              >
                <item.icon className={`w-4 h-4 ${item.color}`} />
                {item.count > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[1rem] h-4 px-0.5 rounded-full bg-blue-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {item.count > 99 ? "99+" : item.count}
                  </span>
                )}
              </div>
              <span className="flex-1 text-sm text-slate-700">{item.label}</span>
              <span
                className={`text-sm font-bold ${item.count > 0 ? item.color : "text-slate-400"}`}
              >
                {item.count}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Secondary lists — stream after stats. */
export async function DashboardFeed({
  companyId,
  employeeView = false,
}: {
  companyId: string | null;
  employeeView?: boolean;
}) {
  const emp = employeeTenantWhere(companyId);
  const viaEmp = viaEmployee(companyId);
  const co = companyTenantWhere(companyId);
  const myEmployeeId = employeeView ? await getMyEmployeeId() : null;
  const tenant = await getTenant();
  const role = tenant?.role ?? "EMPLOYEE";
  const isHr = HR_ROLES.includes(role as (typeof HR_ROLES)[number]);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  let myDepartmentId: string | null = null;
  if (!isHr && tenant?.userId) {
    const me = await db.employee.findFirst({
      where: {
        userId: tenant.userId,
        ...(companyId ? { user: { companyId } } : {}),
      },
      select: { departmentId: true },
    });
    myDepartmentId = me?.departmentId ?? null;
  }

  const alertAudienceFilter = isHr
    ? {}
    : {
        AND: [
          {
            OR: [
              { targetRole: "ALL" },
              { targetRole: "EMPLOYEE" },
              { targetRole: role },
            ],
          },
          {
            OR: [
              { targetDepartmentId: null },
              ...(myDepartmentId
                ? [{ targetDepartmentId: myDepartmentId }]
                : []),
            ],
          },
        ],
      };

  const [departments, recentEmployees, recentLeaves, recentTickets, upcomingAlerts, hrAlerts] =
    await Promise.all([
      db.department.findMany({
        where: co,
        select: {
          id: true,
          name: true,
          _count: { select: { employees: { where: emp } } },
        },
        orderBy: { name: "asc" },
        take: 6,
      }),
      db.employee.findMany({
        where: emp,
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          position: { select: { title: true } },
        },
      }),
      db.leaveRequest.findMany({
        where: {
          ...viaEmp,
          ...(employeeView
            ? { employeeId: myEmployeeId ?? "__none__" }
            : {}),
        },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          totalDays: true,
          employee: { select: { firstName: true, lastName: true } },
          leaveType: { select: { name: true } },
        },
      }),
      db.ticket.findMany({
        where: viaEmp,
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          category: true,
          status: true,
          priority: true,
          employee: { select: { firstName: true, lastName: true } },
        },
      }),
      // Newest created first so recently added events appear on top
      db.alert.findMany({
        where: {
          isSent: false,
          scheduledAt: { gte: startOfToday },
          ...co,
          ...alertAudienceFilter,
        },
        orderBy: [{ createdAt: "desc" }, { scheduledAt: "asc" }],
        take: 8,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          scheduledAt: true,
          createdAt: true,
          targetRole: true,
          venue: true,
          targetDepartment: { select: { name: true } },
        },
      }),
      isHr || employeeView
        ? db.alert.findMany({
            where: {
              ...co,
              ...(employeeView
                ? {
                    isSent: false,
                    scheduledAt: { gte: startOfToday },
                    ...alertAudienceFilter,
                  }
                : {}),
            },
            orderBy: { scheduledAt: "desc" },
            take: 5,
            select: {
              id: true,
              type: true,
              title: true,
              scheduledAt: true,
              isSent: true,
              targetRole: true,
              venue: true,
              targetDepartment: { select: { name: true } },
            },
          })
        : Promise.resolve([]),
    ]);

  const maxEmpDept = Math.max(
    ...departments.map((dep) => dep._count.employees),
    1
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800 text-sm">New Employees</h3>
              {!employeeView && (
                <Link
                  href="/dashboard/employees"
                  className="text-xs text-blue-600 hover:underline flex items-center gap-0.5"
                >
                  All <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {recentEmployees.map((e) => {
                const row = (
                  <>
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-xs font-bold text-white">
                      {e.firstName[0]}
                      {e.lastName[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">
                        {e.firstName} {e.lastName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{e.position.title}</p>
                    </div>
                  </>
                );
                return employeeView ? (
                  <div key={e.id} className="flex items-center gap-3 px-5 py-3">
                    {row}
                  </div>
                ) : (
                  <Link
                    href={`/dashboard/employees/${e.id}`}
                    key={e.id}
                    className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors"
                  >
                    {row}
                  </Link>
                );
              })}
              {recentEmployees.length === 0 && (
                <p className="text-sm text-slate-500 text-center py-6">No employees yet</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800 text-sm">
                {employeeView ? "My Leave" : "Leave Requests"}
              </h3>
              <Link
                href="/dashboard/leave"
                className="text-xs text-blue-600 hover:underline flex items-center gap-0.5"
              >
                All <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {recentLeaves.map((leave) => (
                <div key={leave.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center text-xs font-bold text-yellow-700">
                    {leave.employee.firstName[0]}
                    {leave.employee.lastName[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {leave.employee.firstName} {leave.employee.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {leave.leaveType.name} · {leave.totalDays}d
                    </p>
                  </div>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      leave.status === "PENDING"
                        ? "bg-yellow-100 text-yellow-700"
                        : leave.status === "APPROVED"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                    }`}
                  >
                    {leave.status}
                  </span>
                </div>
              ))}
              {recentLeaves.length === 0 && (
                <p className="text-sm text-slate-500 text-center py-6">No leave requests</p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800 text-sm">
              Headcount by Department
            </h3>
            {!employeeView && (
              <Link
                href="/dashboard/employees"
                className="text-xs text-blue-600 hover:underline flex items-center gap-0.5"
              >
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
          <div className="px-5 py-4 space-y-3">
            {departments.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-4">
                No departments configured
              </p>
            ) : (
              departments.map((dep) => (
                <div key={dep.id} className="flex items-center gap-3">
                  <div className="w-28 text-xs text-slate-600 truncate font-medium">
                    {dep.name}
                  </div>
                  <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-2 rounded-full bg-gradient-to-r from-blue-400 to-blue-600"
                      style={{
                        width: `${(dep._count.employees / maxEmpDept) * 100}%`,
                      }}
                    />
                  </div>
                  {!employeeView && (
                    <div className="w-8 text-xs text-slate-600 font-bold text-right">
                      {dep._count.employees}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800 text-sm">Upcoming Events</h3>
            {!employeeView && (
              <Link
                href="/dashboard/alerts"
                className="text-xs text-blue-600 hover:underline flex items-center gap-0.5"
              >
                All <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
          <div>
            <UpcomingEventsList
              events={upcomingAlerts.map((alert) => ({
                id: alert.id,
                type: alert.type,
                title: alert.title,
                message: alert.message,
                scheduledAt: alert.scheduledAt.toISOString(),
                targetRole: alert.targetRole,
                venue: alert.venue,
                departmentName: alert.targetDepartment?.name ?? null,
              }))}
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-800 text-sm">Help Desk Tickets</h3>
            <Link
              href="/dashboard/helpdesk"
              className="text-xs text-blue-600 hover:underline flex items-center gap-0.5"
            >
              All <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentTickets.map((ticket) => (
              <Link
                href={`/dashboard/helpdesk/${ticket.id}`}
                key={ticket.id}
                className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                  <NotebookPen className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-slate-800 truncate">
                    {ticket.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {ticket.employee.firstName} · {ticket.category}
                  </p>
                </div>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${
                    ticket.status === "OPEN"
                      ? "bg-blue-100 text-blue-700"
                      : ticket.status === "CLOSED" || ticket.status === "RESOLVED"
                        ? "bg-slate-100 text-slate-600"
                        : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {ticket.status}
                </span>
              </Link>
            ))}
            {recentTickets.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-5">No tickets</p>
            )}
          </div>
        </div>

        {(isHr || employeeView) && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800 text-sm flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-slate-500" />
                Alerts
              </h3>
              {isHr && (
                <Link
                  href="/dashboard/alerts"
                  className="text-xs text-blue-600 hover:underline flex items-center gap-0.5"
                >
                  Manage <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {hrAlerts.map((alert) => (
                <Link
                  key={alert.id}
                  href={isHr ? "/dashboard/alerts" : "/dashboard"}
                  className="flex items-center gap-2 px-5 py-3 hover:bg-slate-50 transition-colors"
                >
                  <span className="text-base">
                    {alertTypeEmoji[alert.type] ?? "🔔"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {alert.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(alert.scheduledAt).toLocaleDateString("en-PK", {
                        month: "short",
                        day: "numeric",
                      })}
                      {" · "}
                      {alert.targetDepartment?.name
                        ? alert.targetDepartment.name
                        : alert.targetRole === "ALL"
                          ? "All employees"
                          : alert.targetRole}
                      {alert.venue ? ` · ${alert.venue}` : ""}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                      alert.isSent
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {alert.isSent ? "Sent" : "Scheduled"}
                  </span>
                </Link>
              ))}
              {hrAlerts.length === 0 && (
                <div className="px-5 py-5 text-center space-y-2">
                  <p className="text-xs text-slate-400">No alerts yet</p>
                  {isHr && (
                    <Link
                      href="/dashboard/alerts/new"
                      className="inline-flex text-xs font-medium text-blue-600 hover:underline"
                    >
                      Create alert
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function DashboardStatsSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-20 rounded-xl bg-slate-200" />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-28 rounded-xl bg-slate-100 border border-slate-200" />
        ))}
      </div>
      <div className="h-16 rounded-xl bg-slate-100" />
    </div>
  );
}

export function DashboardFeedSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse">
      <div className="lg:col-span-2 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-64 rounded-xl bg-slate-100" />
          <div className="h-64 rounded-xl bg-slate-100" />
        </div>
        <div className="h-48 rounded-xl bg-slate-100" />
      </div>
      <div className="space-y-4">
        <div className="h-40 rounded-xl bg-slate-100" />
        <div className="h-40 rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}
