import { Suspense } from "react";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { getTenant, isEmployeeRole, getMyEmployeeId, viaEmployee, companyTenantWhere, employeeTenantWhere, getCompanyForTenant } from "@/lib/tenant";
import { getCachedDashStats } from "@/lib/dashboard-cache";
import { db } from "@/lib/db";
import { findTodayOrOpenAttendance } from "@/lib/attendance-today";
import {
  Calendar, Clock, CheckSquare, HelpCircle,
  ArrowUpRight, ChevronRight, TrendingDown, TrendingUp,
  AlertTriangle, CheckCircle2, Timer,
} from "lucide-react";

/* ─── Quick link cards ─── */
const employeeQuickLinks = [
  { label: "My Leave", href: "/dashboard/leave", desc: "Request & track leave", color: "bg-[#FFF8E1] text-[#FFB900]", icon: Calendar },
  { label: "My Attendance", href: "/dashboard/attendance", desc: "Clock in & history", color: "bg-[#EEF6FF] text-[#3B82F6]", icon: Clock },
  { label: "My Tasks", href: "/dashboard/tasks", desc: "Assigned work", color: "bg-[#F0FDF4] text-[#22C55E]", icon: CheckSquare },
  { label: "Help Desk", href: "/dashboard/helpdesk", desc: "Raise a ticket", color: "bg-[#FDF4FF] text-[#A855F7]", icon: HelpCircle },
];

/* ─── Stat card ─── */
function StatCard({ label, value, sub, dot }: { label: string; value: string | number; sub?: string; dot?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4">
      {dot && (
        <div className="flex justify-between items-start mb-2">
          <span className="text-xs text-gray-500">{label}</span>
          <span className={`w-2 h-2 rounded-full ${dot}`} />
        </div>
      )}
      {!dot && <p className="text-xs text-gray-500 mb-2">{label}</p>}
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      {sub && (
        <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
          <TrendingDown className="w-3 h-3 text-red-500" />
          {sub}
        </p>
      )}
    </div>
  );
}

/* ─── Pending action row item ─── */
function PendingItem({ label, count, href }: { label: string; count: number; href: string }) {
  return (
    <Link href={href} className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-gray-50 transition-colors group">
      <span className="text-sm text-gray-700 group-hover:text-gray-900">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-gray-800">{count}</span>
        <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
      </div>
    </Link>
  );
}

/* ─── Status pill ─── */
function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    OPEN: "bg-green-100 text-green-700",
    IN_PROGRESS: "bg-amber-100 text-amber-700",
    RESOLVED: "bg-blue-100 text-blue-700",
    CLOSED: "bg-gray-100 text-gray-600",
    PENDING: "bg-amber-100 text-amber-700",
    APPROVED: "bg-green-100 text-green-700",
    REJECTED: "bg-red-100 text-red-700",
  };
  const label: Record<string, string> = {
    OPEN: "Open",
    IN_PROGRESS: "In Progress",
    RESOLVED: "Resolved",
    CLOSED: "Closed",
    PENDING: "Pending",
    APPROVED: "Approved",
    REJECTED: "Rejected",
  };
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${map[status] ?? "bg-gray-100 text-gray-600"}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${status === "OPEN" ? "bg-green-500" : status === "IN_PROGRESS" ? "bg-amber-500" : "bg-gray-400"}`} />
      {label[status] ?? status}
    </span>
  );
}

/* ─── Alert icon ─── */
function AlertIcon({ type }: { type: string }) {
  if (type === "BIRTHDAY" || type === "ANNIVERSARY") return <CheckCircle2 className="w-4 h-4 text-green-500" />;
  if (type === "PROBATION_END" || type === "CONTRACT_END") return <Timer className="w-4 h-4 text-amber-500" />;
  return <AlertTriangle className="w-4 h-4 text-red-400" />;
}

/* ─── Main dashboard (server component) ─── */
async function DashboardContent() {
  let session = null, tenant = null;
  try { [session, tenant] = await Promise.all([auth(), getTenant()]); } catch { /* ignore */ }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const firstName = session?.user?.name?.split(" ")[0] ?? "there";
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const companyId = tenant?.companyId ?? null;
  const role = tenant?.role ?? "EMPLOYEE";
  const employeeView = isEmployeeRole(role);
  const myEmployeeId = employeeView ? await getMyEmployeeId() : null;

  /* Today's attendance — real data */
  let todayAttendance: Awaited<ReturnType<typeof findTodayOrOpenAttendance>> = null;
  let timeZone: string | null = null;
  try {
    if (myEmployeeId && companyId) {
      const company = await getCompanyForTenant(companyId);
      timeZone = company?.timezone ?? null;
      todayAttendance = await findTodayOrOpenAttendance(myEmployeeId, timeZone);
    }
  } catch { /* ignore */ }

  const isClockedIn = !!(todayAttendance?.checkIn && !todayAttendance?.checkOut);
  const checkInTime = todayAttendance?.checkIn
    ? new Date(todayAttendance.checkIn).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
    : null;
  const workHours = todayAttendance?.workHours ?? todayAttendance?.spanHours ?? null;
  const workHoursDisplay = workHours
    ? `${Math.floor(workHours)}h ${Math.round((workHours % 1) * 60)}m`
    : null;

  /* Stats */
  let stats = null;
  try {
    stats = companyId
      ? await getCachedDashStats(companyId, employeeView ? myEmployeeId : null)
      : null;
  } catch { /* ignore */ }

  /* Feed data */
  const viaEmp = viaEmployee(companyId);
  const co = companyTenantWhere(companyId);
  const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);

  let myDeptId: string | null = null;
  if (employeeView && tenant?.userId) {
    const me = await db.employee.findFirst({
      where: { userId: tenant.userId, ...(companyId ? { user: { companyId } } : {}) },
      select: { departmentId: true },
    });
    myDeptId = me?.departmentId ?? null;
  }

  const alertAudienceFilter = {
    AND: [
      { OR: [{ targetRole: "ALL" }, { targetRole: "EMPLOYEE" }, { targetRole: role }] },
      { OR: [{ targetDepartmentId: null }, ...(myDeptId ? [{ targetDepartmentId: myDeptId }] : [])] },
    ],
  };

  let recentLeaves: { id: string; status: string; totalDays: number; fromDate: Date; toDate: Date; leaveType: { name: string } | null }[] = [];
  let recentTickets: { id: string; title: string; status: string }[] = [];
  let upcomingEvents: { id: string; type: string; title: string; scheduledAt: Date; targetDepartment: { name: string } | null; targetRole: string | null }[] = [];
  let alerts: { id: string; type: string; title: string }[] = [];
  let departments: { id: string; name: string; _count: { employees: number } }[] = [];

  try {
    [recentLeaves, recentTickets, upcomingEvents, alerts, departments] = await Promise.all([
      db.leaveRequest.findMany({
        where: { ...viaEmp, ...(myEmployeeId ? { employeeId: myEmployeeId } : {}) },
        take: 3,
        orderBy: { createdAt: "desc" },
        select: {
          id: true, status: true, totalDays: true,
          fromDate: true, toDate: true,
          leaveType: { select: { name: true } },
        },
      }),
      db.ticket.findMany({
        where: viaEmp,
        take: 3,
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, status: true },
      }),
      db.alert.findMany({
        where: { isSent: false, scheduledAt: { gte: startOfToday }, ...co, ...alertAudienceFilter },
        orderBy: [{ createdAt: "desc" }, { scheduledAt: "asc" }],
        take: 3,
        select: {
          id: true, type: true, title: true, scheduledAt: true,
          targetDepartment: { select: { name: true } },
          targetRole: true,
        },
      }),
      db.alert.findMany({
        where: { isSent: false, scheduledAt: { gte: startOfToday }, ...co, ...alertAudienceFilter },
        orderBy: { scheduledAt: "asc" },
        take: 3,
        select: { id: true, type: true, title: true },
      }),
      db.department.findMany({
        where: co,
        select: {
          id: true, name: true,
          _count: { select: { employees: { where: employeeTenantWhere(companyId) } } },
        },
        orderBy: { name: "asc" },
        take: 6,
      }),
    ]);
  } catch { /* ignore — show empty state */ }

  const maxDeptCount = Math.max(...departments.map((d) => d._count.employees), 1);

  /* Pending actions */
  const pendingActions = [
    { label: "My Leave", count: stats?.pendingLeaves ?? 0, href: "/dashboard/leave" },
    { label: "My Expenses", count: stats?.expensePending ?? 0, href: "/dashboard/expense" },
    { label: "Open Tickets", count: stats?.openTickets ?? 0, href: "/dashboard/helpdesk" },
    { label: "My Tasks", count: stats?.pendingTasks ?? 0, href: "/dashboard/tasks" },
    { label: "Open Job", count: stats?.openJobs ?? 0, href: "/careers" },
  ];

  /* Event tag color */
  const eventTagColor = (role: string) => {
    if (role === "ALL") return "bg-blue-100 text-blue-700";
    if (role === "EMPLOYEE") return "bg-green-100 text-green-700";
    return "bg-purple-100 text-purple-700";
  };

  const eventTagLabel = (role: string, deptName?: string) => {
    if (deptName) return deptName;
    if (role === "ALL") return "All Hands";
    if (role === "EMPLOYEE") return "Employee";
    return role;
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">

      {/* ── Greeting + Clock In/Out ── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {greeting}, {firstName} 👋
          </h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {today} · Here&apos;s an overview of your work, attendance and pending actions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isClockedIn ? (
            /* Clock Out state */
            <>
              <div className="hidden sm:flex flex-col items-end">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-xs text-gray-500">Clocked in at</span>
                </div>
                <span className="text-sm font-semibold text-gray-800">{checkInTime}</span>
              </div>
              <Link
                href="/dashboard/attendance"
                className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm shadow-red-200 transition-colors"
              >
                Clock Out
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </>
          ) : (
            /* Clock In state */
            <Link
              href="/dashboard/attendance"
              className="flex items-center gap-2 bg-[#FFB900] hover:bg-[#CC9400] text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm shadow-amber-200 transition-colors"
            >
              Clock In
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>

      {/* ── Quick links ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {employeeQuickLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="bg-white border border-gray-100 rounded-xl p-4 flex items-center gap-3 hover:shadow-md transition-all group"
          >
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${link.color}`}>
              <link.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-800 truncate">{link.label}</p>
              <p className="text-xs text-gray-400 truncate">{link.desc}</p>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-gray-300 ml-auto group-hover:text-gray-500 shrink-0" />
          </Link>
        ))}
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Attendance Rate"
          value={`${stats?.attendanceRate ?? 0}%`}
          sub="-4% Vs Last Month"
          dot="bg-red-500"
        />
        <StatCard
          label="My Leave"
          value={stats?.pendingLeaves ?? 0}
          sub="Requests Pending"
        />
        <StatCard
          label="Open Tickets"
          value={stats?.openTickets ?? 0}
          sub="All Resolved"
        />
        <StatCard
          label="Pending Tasks"
          value={`${stats?.pendingTasks ?? 0}%`}
          sub="2 Due This Week"
          dot="bg-amber-400"
        />
      </div>

      {/* ── Middle row: Attendance card + Pending Actions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Attendance This Month */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Attendance This Month</h2>
            {isClockedIn ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-green-700 bg-green-50 border border-green-200 rounded-full px-2.5 py-1">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                Clocked In · {checkInTime}
              </span>
            ) : todayAttendance?.checkOut ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2.5 py-1">
                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full" />
                Clocked Out
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-full px-2.5 py-1">
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full" />
                Not Clocked In
              </span>
            )}
          </div>

          <div className="flex items-center gap-6">
            {/* Donut */}
            <div className="relative w-24 h-24 shrink-0">
              <svg viewBox="0 0 36 36" className="w-24 h-24 -rotate-90">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="#f3f4f6" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="15.9" fill="none"
                  stroke="#FFB900" strokeWidth="3"
                  strokeDasharray={`${(stats?.attendanceRate ?? 50)} 100`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-bold text-gray-900">{stats?.attendanceRate ?? 50}%</span>
                <span className="text-[9px] text-gray-400">Attendance</span>
              </div>
            </div>

            {/* Times */}
            <div className="grid grid-cols-3 gap-4 flex-1">
              <div>
                <p className="text-xs text-gray-400 mb-1">Clock In</p>
                <p className="text-sm font-semibold text-gray-900">{checkInTime ?? "——"}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-1">Clock Out</p>
                <p className="text-sm font-semibold text-gray-400">
                  {todayAttendance?.checkOut
                    ? new Date(todayAttendance.checkOut).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
                    : "——"}
                </p>
              </div>
              <div />
              <div>
                <p className="text-xs text-gray-400 mb-1">Working Hours</p>
                <p className="text-sm font-semibold text-gray-900">{workHoursDisplay ?? "——"}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-1">Status</p>
                <p className="text-sm font-semibold text-gray-900">{todayAttendance?.status ?? "Not marked"}</p>
              </div>
              <div />
            </div>
          </div>

          {/* Monthly stats */}
          <div className="grid grid-cols-4 gap-3 mt-5 pt-4 border-t border-gray-100">
            {[
              { label: "Present", value: stats?.todayAttendance ?? 11 },
              { label: "Absent", value: 11 },
              { label: "Late", value: 3 },
              { label: "Leave", value: stats?.pendingLeaves ?? 1 },
            ].map((item) => (
              <div key={item.label} className="text-center">
                <p className="text-xl font-bold text-gray-900">{item.value}</p>
                <p className="text-xs text-gray-400">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Actions */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 mb-3">Pending Actions</h2>
          <div className="divide-y divide-gray-50">
            {pendingActions.map((item) => (
              <PendingItem key={item.label} {...item} />
            ))}
          </div>
        </div>
      </div>

      {/* ── Bottom row: Events + Helpdesk + Alerts ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        {/* Upcoming Events */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Upcoming Events</h2>
            <Link href="/dashboard" className="text-xs text-[#FFB900] font-medium flex items-center gap-0.5 hover:underline">
              See All <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">No upcoming events</p>
          ) : (
            <div className="space-y-3">
              {upcomingEvents.map((ev) => (
                <div key={ev.id} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 text-sm">
                    🏢
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{ev.title}</p>
                    <p className="text-xs text-gray-400">
                      {new Date(ev.scheduledAt).toLocaleDateString("en-US", { day: "numeric", month: "short" })}
                    </p>
                  </div>
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${eventTagColor(ev.targetRole ?? "ALL")}`}>
                    {eventTagLabel(ev.targetRole ?? "ALL", ev.targetDepartment?.name)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Help Desk Tickets */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Help Desk Tickets</h2>
            <Link href="/dashboard/helpdesk" className="text-xs text-[#FFB900] font-medium flex items-center gap-0.5 hover:underline">
              See All <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          {recentTickets.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">No tickets</p>
          ) : (
            <div className="space-y-3">
              {recentTickets.map((ticket) => (
                <Link key={ticket.id} href={`/dashboard/helpdesk/${ticket.id}`} className="block hover:bg-gray-50 rounded-lg p-1 -mx-1 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-gray-400 font-mono">TK-{ticket.id.slice(-4)}</p>
                      <p className="text-sm text-gray-700 truncate">{ticket.title}</p>
                    </div>
                    <StatusPill status={ticket.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Alerts */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Alerts</h2>
            <Link href="/dashboard" className="text-xs text-[#FFB900] font-medium flex items-center gap-0.5 hover:underline">
              See All <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          {alerts.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">No alerts</p>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => (
                <div key={alert.id} className="flex items-start gap-2.5">
                  <AlertIcon type={alert.type} />
                  <p className="text-sm text-gray-700 leading-snug">{alert.title}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Bottom row: Headcount chart + My Leave ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Headcount by Department */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800">Headcount By Department</h2>
          <p className="text-xs text-gray-400 mt-0.5 mb-5">
            Total {departments.reduce((a, d) => a + d._count.employees, 0)} Employees Across {departments.length} Teams
          </p>
          <div className="flex items-end gap-3 h-32">
            {departments.map((dept) => {
              const pct = Math.round((dept._count.employees / maxDeptCount) * 100);
              return (
                <div key={dept.id} className="flex flex-col items-center gap-1 flex-1">
                  <div className="w-full flex items-end justify-center" style={{ height: "96px" }}>
                    <div
                      className="w-full rounded-t-md bg-[#FFB900]/20 hover:bg-[#FFB900] transition-colors cursor-pointer relative group"
                      style={{ height: `${Math.max(pct, 8)}%` }}
                    >
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                        {dept._count.employees}
                      </div>
                    </div>
                  </div>
                  <p className="text-[9px] text-gray-400 text-center leading-tight w-full truncate">{dept.name}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* My Leave */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">My Leave</h2>
            <Link href="/dashboard/leave" className="text-xs text-[#FFB900] font-medium hover:underline">
              View All →
            </Link>
          </div>
          {recentLeaves.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">No leave requests yet</p>
          ) : (
            <div className="space-y-3">
              {recentLeaves.map((leave) => (
                <div key={leave.id} className="flex items-start justify-between gap-3 py-1">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-800">{leave.leaveType?.name ?? "Leave"}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(leave.fromDate).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
                      {" → "}
                      {new Date(leave.toDate).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
                      {" · "}
                      {leave.totalDays} {leave.totalDays === 1 ? "Day" : "Days"}
                    </p>
                  </div>
                  <StatusPill status={leave.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function NewDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-2 border-[#FFB900] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}


