import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatCurrency } from "@/lib/utils";
import { companyTenantWhere, employeeTenantWhere, getTenant, viaEmployee } from "@/lib/tenant";
import { Users, Clock, Calendar, DollarSign, TrendingUp, UserPlus, HelpCircle, BarChart3, CheckSquare, ArrowRight, AlertCircle, Briefcase } from "lucide-react";
import Link from "next/link";

async function getDashboardData(companyId: string | null) {
  const emp = employeeTenantWhere(companyId);
  const viaEmp = viaEmployee(companyId);
  const co = companyTenantWhere(companyId);
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const todayStart = new Date(now.setHours(0, 0, 0, 0));
  const todayEnd = new Date(now.setHours(23, 59, 59, 999));

  const [
    totalEmployees, activeEmployees, pendingLeaves, openTickets,
    openJobs, todayAttendance, pendingTasks, departments,
    recentEmployees, recentLeaves, recentTickets,
    payrollMonth, upcomingAlerts, expensePending,
  ] = await Promise.all([
    db.employee.count({ where: emp }),
    db.employee.count({ where: { ...emp, status: "ACTIVE" } }),
    db.leaveRequest.count({ where: { status: "PENDING", ...viaEmp } }),
    db.ticket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] }, ...viaEmp } }),
    db.jobPosting.count({ where: { status: "OPEN", department: co } }),
    db.attendance.count({ where: { date: { gte: todayStart, lte: todayEnd }, ...viaEmp } }),
    db.task.count({ where: { status: { in: ["TODO", "IN_PROGRESS", "REVIEW"] }, assignee: emp } }),
    db.department.findMany({
      where: co,
      select: {
        id: true,
        name: true,
        _count: { select: { employees: { where: emp } } },
      },
      orderBy: { name: "asc" },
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
      where: viaEmp,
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
    db.payrollRecord.aggregate({
      _sum: { netPay: true },
      where: { month, year, status: { in: ["PROCESSED", "PAID"] }, ...viaEmp },
    }),
    db.alert.findMany({
      where: { isSent: false, scheduledAt: { gte: new Date() }, ...co },
      orderBy: { scheduledAt: "asc" },
      take: 5,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        scheduledAt: true,
      },
    }),
    db.expenseClaim.count({ where: { status: "PENDING", ...viaEmp } }),
  ]);

  return {
    totalEmployees, activeEmployees, pendingLeaves, openTickets,
    openJobs, todayAttendance, pendingTasks,
    departments, recentEmployees, recentLeaves, recentTickets,
    payrollMonth: payrollMonth._sum.netPay ?? 0,
    upcomingAlerts, expensePending,
    attendanceRate: totalEmployees > 0 ? Math.round((todayAttendance / Math.max(activeEmployees, 1)) * 100) : 0,
  };
}

const statCards = [
  { label: "Total Employees", key: "totalEmployees", icon: Users, color: "bg-blue-500", href: "/dashboard/employees" },
  { label: "Active Today", key: "todayAttendance", icon: Clock, color: "bg-green-500", href: "/dashboard/attendance" },
  { label: "Pending Leaves", key: "pendingLeaves", icon: Calendar, color: "bg-yellow-500", href: "/dashboard/leave" },
  { label: "Open Tickets", key: "openTickets", icon: HelpCircle, color: "bg-red-500", href: "/dashboard/helpdesk" },
  { label: "Open Positions", key: "openJobs", icon: UserPlus, color: "bg-purple-500", href: "/dashboard/recruitment" },
  { label: "Pending Tasks", key: "pendingTasks", icon: CheckSquare, color: "bg-cyan-500", href: "/dashboard/tasks" },
];

const quickLinks = [
  { label: "Add Employee", href: "/dashboard/employees/new", icon: Users, desc: "Register new hire" },
  { label: "Process Payroll", href: "/dashboard/payroll", icon: DollarSign, desc: "Run monthly payroll" },
  { label: "View Reports", href: "/dashboard/reports", icon: BarChart3, desc: "Analytics & insights" },
  { label: "Post Job", href: "/dashboard/recruitment/new", icon: UserPlus, desc: "Create job opening" },
];

const alertTypeEmoji: Record<string, string> = {
  BIRTHDAY: "🎂", ANNIVERSARY: "🎉", PROBATION_END: "⏰",
  CONTRACT_END: "📋", LEAVE_BALANCE: "📅", DOCUMENT_EXPIRY: "🗂️",
};

export default async function DashboardPage() {
  const session = await auth();
  const tenant = await getTenant();
  const d = await getDashboardData(tenant?.companyId ?? null);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const maxEmpDept = Math.max(...d.departments.map(dep => dep._count.employees), 1);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-blue-800 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{greeting}, {session?.user?.name?.split(" ")[0]} 👋</h1>
            <p className="text-blue-200 mt-0.5 text-sm">
              {new Date().toLocaleDateString("en-PK", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </p>
          </div>
          <div className="hidden md:flex items-center gap-6 text-center">
            <div>
              <p className="text-3xl font-bold text-white">{d.attendanceRate}%</p>
              <p className="text-xs text-blue-300">Attendance Rate</p>
            </div>
            <div className="w-px h-10 bg-white/20" />
            <div>
              <p className="text-3xl font-bold text-green-300">{formatCurrency(d.payrollMonth)}</p>
              <p className="text-xs text-blue-300">Payroll This Month</p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {statCards.map((card) => (
          <Link key={card.key} href={card.href}
            className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition-all group hover:border-blue-200">
            <div className={`w-10 h-10 ${card.color} rounded-lg flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}>
              <card.icon className="w-5 h-5 text-white" />
            </div>
            <p className="text-2xl font-bold text-slate-800">
              {d[card.key as keyof typeof d] as number}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 leading-tight">{card.label}</p>
          </Link>
        ))}
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {quickLinks.map((link) => (
          <Link key={link.href} href={link.href}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3 hover:shadow-md hover:border-blue-200 transition-all group">
            <div className="w-9 h-9 bg-blue-50 group-hover:bg-blue-100 rounded-lg flex items-center justify-center transition-colors">
              <link.icon className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">{link.label}</p>
              <p className="text-xs text-slate-500">{link.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Activity - 2 cols */}
        <div className="lg:col-span-2 space-y-6">
          {/* Recent Employees + Leaves */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Recent Employees */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <h3 className="font-semibold text-slate-800 text-sm">New Employees</h3>
                <Link href="/dashboard/employees" className="text-xs text-blue-600 hover:underline flex items-center gap-0.5">
                  All <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {d.recentEmployees.map((emp) => (
                  <Link href={`/dashboard/employees/${emp.id}`} key={emp.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors">
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-xs font-bold text-white">
                      {emp.firstName[0]}{emp.lastName[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">{emp.firstName} {emp.lastName}</p>
                      <p className="text-xs text-slate-500 truncate">{emp.position.title}</p>
                    </div>
                  </Link>
                ))}
                {d.recentEmployees.length === 0 && (
                  <p className="text-sm text-slate-500 text-center py-6">No employees yet</p>
                )}
              </div>
            </div>

            {/* Pending Leaves */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <h3 className="font-semibold text-slate-800 text-sm">Leave Requests</h3>
                <Link href="/dashboard/leave" className="text-xs text-blue-600 hover:underline flex items-center gap-0.5">
                  All <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {d.recentLeaves.map((leave) => (
                  <div key={leave.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center text-xs font-bold text-yellow-700">
                      {leave.employee.firstName[0]}{leave.employee.lastName[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">{leave.employee.firstName} {leave.employee.lastName}</p>
                      <p className="text-xs text-slate-500">{leave.leaveType.name} · {leave.totalDays}d</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${leave.status === "PENDING" ? "bg-yellow-100 text-yellow-700" : leave.status === "APPROVED" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                      {leave.status}
                    </span>
                  </div>
                ))}
                {d.recentLeaves.length === 0 && (
                  <p className="text-sm text-slate-500 text-center py-6">No leave requests</p>
                )}
              </div>
            </div>
          </div>

          {/* Department Headcount */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800 text-sm">Headcount by Department</h3>
              <Link href="/dashboard/employees" className="text-xs text-blue-600 hover:underline flex items-center gap-0.5">View all <ArrowRight className="w-3 h-3" /></Link>
            </div>
            <div className="px-5 py-4 space-y-3">
              {d.departments.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">No departments configured</p>
              ) : (
                d.departments.slice(0, 6).map(dep => (
                  <div key={dep.id} className="flex items-center gap-3">
                    <div className="w-28 text-xs text-slate-600 truncate font-medium">{dep.name}</div>
                    <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="h-2 rounded-full bg-gradient-to-r from-blue-400 to-blue-600 transition-all duration-500"
                        style={{ width: `${(dep._count.employees / maxEmpDept) * 100}%` }}
                      />
                    </div>
                    <div className="w-8 text-xs text-slate-600 font-bold text-right">{dep._count.employees}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-4">
          {/* Pending Actions */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800 text-sm">Pending Actions</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {[
                { label: "Leave Approvals", count: d.pendingLeaves, href: "/dashboard/leave", color: "text-yellow-600", bg: "bg-yellow-50", icon: Calendar },
                { label: "Expense Claims", count: d.expensePending, href: "/dashboard/expense", color: "text-orange-600", bg: "bg-orange-50", icon: DollarSign },
                { label: "Open Tickets", count: d.openTickets, href: "/dashboard/helpdesk", color: "text-red-600", bg: "bg-red-50", icon: AlertCircle },
                { label: "Pending Tasks", count: d.pendingTasks, href: "/dashboard/tasks", color: "text-cyan-600", bg: "bg-cyan-50", icon: CheckSquare },
                { label: "Open Jobs", count: d.openJobs, href: "/dashboard/recruitment", color: "text-purple-600", bg: "bg-purple-50", icon: Briefcase },
              ].map(item => (
                <Link href={item.href} key={item.label}
                  className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors">
                  <div className={`w-8 h-8 ${item.bg} rounded-lg flex items-center justify-center flex-shrink-0`}>
                    <item.icon className={`w-4 h-4 ${item.color}`} />
                  </div>
                  <span className="flex-1 text-sm text-slate-700">{item.label}</span>
                  <span className={`text-sm font-bold ${item.count > 0 ? item.color : "text-slate-400"}`}>{item.count}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Upcoming Alerts */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800 text-sm">Upcoming Events</h3>
              <Link href="/dashboard/alerts" className="text-xs text-blue-600 hover:underline flex items-center gap-0.5">
                All <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {d.upcomingAlerts.map(alert => (
                <div key={alert.id} className="px-5 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{alertTypeEmoji[alert.type] ?? "🔔"}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{alert.title}</p>
                      <p className="text-xs text-slate-500">{new Date(alert.scheduledAt).toLocaleDateString("en-PK", { month: "short", day: "numeric" })}</p>
                    </div>
                  </div>
                </div>
              ))}
              {d.upcomingAlerts.length === 0 && (
                <div className="px-5 py-5 text-center">
                  <p className="text-xs text-slate-400">No upcoming events</p>
                  <Link href="/dashboard/alerts" className="text-xs text-blue-600 hover:underline mt-1 block">Auto-generate alerts →</Link>
                </div>
              )}
            </div>
          </div>

          {/* Open Tickets */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-800 text-sm">Help Desk Tickets</h3>
              <Link href="/dashboard/helpdesk" className="text-xs text-blue-600 hover:underline flex items-center gap-0.5">
                All <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {d.recentTickets.map((ticket) => (
                <Link href={`/dashboard/helpdesk/${ticket.id}`} key={ticket.id}
                  className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${ticket.priority === "HIGH" || ticket.priority === "CRITICAL" ? "bg-red-500" : ticket.priority === "MEDIUM" ? "bg-yellow-500" : "bg-green-500"}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-800 truncate">{ticket.title}</p>
                    <p className="text-xs text-slate-500">{ticket.employee.firstName} · {ticket.category}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${ticket.status === "OPEN" ? "bg-blue-100 text-blue-700" : "bg-yellow-100 text-yellow-700"}`}>
                    {ticket.status}
                  </span>
                </Link>
              ))}
              {d.recentTickets.length === 0 && (
                <p className="text-xs text-slate-500 text-center py-5">No tickets</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
