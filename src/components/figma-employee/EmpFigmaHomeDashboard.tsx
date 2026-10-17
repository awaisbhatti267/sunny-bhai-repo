import Link from "next/link";
import {
  Calendar,
  Clock,
  CheckSquare,
  HelpCircle,
  Briefcase,
  Receipt,
  Bell,
  ArrowRight,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  companyTenantWhere,
  employeeTenantWhere,
  getCompanyForTenant,
  getMyEmployeeId,
  getTenant,
} from "@/lib/tenant";
import { findTodayOrOpenAttendance } from "@/lib/attendance-today";
import { resolveCompanyTimezone } from "@/lib/timezone-display";
import { formatDate } from "@/lib/utils";
import { EmpFigmaClockPanel } from "./EmpFigmaClockPanel";

const quickLinks = [
  {
    label: "My Leave",
    desc: "Request & track leave",
    href: "/dashboard/leave",
    icon: Calendar,
    accent: "#FFB900",
  },
  {
    label: "My Attendance",
    desc: "Clock in & history",
    href: "/dashboard/attendance",
    icon: Clock,
    accent: "#FDF4DF",
  },
  {
    label: "My Tasks",
    desc: "Assigned work",
    href: "/dashboard/tasks",
    icon: CheckSquare,
    accent: "#FDF4DF",
  },
  {
    label: "Help Desk",
    desc: "Raise a ticket",
    href: "/dashboard/helpdesk",
    icon: HelpCircle,
    accent: "#FDF4DF",
  },
] as const;

function greetingForHour(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export async function EmpFigmaHomeDashboard() {
  const [session, tenant] = await Promise.all([auth(), getTenant()]);
  const companyId = tenant?.companyId ?? null;
  const employeeId = await getMyEmployeeId();
  const company = companyId ? await getCompanyForTenant(companyId) : null;
  const timeZone = resolveCompanyTimezone(company?.timezone);
  const emp = employeeTenantWhere(companyId);
  const co = companyTenantWhere(companyId);

  const now = new Date();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
    23,
    59,
    59,
    999
  );
  const firstName = session?.user?.name?.split(" ")[0] ?? "there";
  const dateLabel = now.toLocaleDateString("en-PK", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const emptyStats = {
    pendingLeaves: 0,
    openTickets: 0,
    pendingTasks: 0,
    expensePending: 0,
    openJobs: 0,
    present: 0,
    absent: 0,
    late: 0,
    leaveDays: 0,
    attendanceRate: 0,
  };

  let stats = emptyStats;
  let todayRec: Awaited<ReturnType<typeof findTodayOrOpenAttendance>> = null;
  let recentLeaves: Array<{
    id: string;
    leaveTypeName: string;
    fromDate: Date;
    toDate: Date;
    totalDays: number;
    status: string;
  }> = [];
  let events: Array<{
    id: string;
    title: string;
    scheduledAt: Date;
    venue: string | null;
  }> = [];
  let tickets: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
  }> = [];
  let alerts: Array<{ id: string; title: string; type: string }> = [];
  let departments: Array<{ name: string; count: number }> = [];

  if (employeeId && companyId) {
    const [
      leavePending,
      openTickets,
      pendingTasks,
      expensePending,
      openJobs,
      monthRecords,
      leaveAgg,
      todayAttendance,
      leaves,
      upcomingEvents,
      myTickets,
      myAlerts,
      deptRows,
    ] = await Promise.all([
      db.leaveRequest.count({
        where: { employeeId, status: "PENDING" },
      }),
      db.ticket.count({
        where: {
          employeeId,
          status: { in: ["OPEN", "IN_PROGRESS"] },
        },
      }),
      db.task.count({
        where: {
          assigneeId: employeeId,
          status: { in: ["TODO", "IN_PROGRESS", "REVIEW"] },
        },
      }),
      db.expenseClaim.count({
        where: { employeeId, status: "PENDING" },
      }),
      db.jobPosting.count({
        where: { status: "OPEN", department: co },
      }),
      db.attendance.findMany({
        where: {
          employeeId,
          date: { gte: monthStart, lte: monthEnd },
        },
        select: { status: true },
      }),
      db.leaveRequest.aggregate({
        where: {
          employeeId,
          status: "APPROVED",
          fromDate: { lte: monthEnd },
          toDate: { gte: monthStart },
        },
        _sum: { totalDays: true },
      }),
      findTodayOrOpenAttendance(employeeId, timeZone),
      db.leaveRequest.findMany({
        where: { employeeId },
        orderBy: { createdAt: "desc" },
        take: 3,
        select: {
          id: true,
          fromDate: true,
          toDate: true,
          totalDays: true,
          status: true,
          leaveType: { select: { name: true } },
        },
      }),
      db.alert.findMany({
        where: {
          ...co,
          isSent: false,
          scheduledAt: { gte: startOfToday },
          OR: [
            { targetRole: "ALL" },
            { targetRole: "EMPLOYEE" },
          ],
        },
        orderBy: [{ createdAt: "desc" }, { scheduledAt: "asc" }],
        take: 4,
        select: {
          id: true,
          title: true,
          scheduledAt: true,
          venue: true,
        },
      }),
      db.ticket.findMany({
        where: { employeeId },
        orderBy: { createdAt: "desc" },
        take: 4,
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
        },
      }),
      db.alert.findMany({
        where: {
          ...co,
          OR: [
            { targetRole: "ALL" },
            { targetRole: "EMPLOYEE" },
          ],
        },
        orderBy: { scheduledAt: "desc" },
        take: 4,
        select: { id: true, title: true, type: true },
      }),
      db.department.findMany({
        where: co,
        select: {
          id: true,
          name: true,
          _count: { select: { employees: { where: emp } } },
        },
        orderBy: { name: "asc" },
        take: 5,
      }),
    ]);

    todayRec = todayAttendance;
    recentLeaves = leaves.map((l) => ({
      id: l.id,
      leaveTypeName: l.leaveType.name,
      fromDate: l.fromDate,
      toDate: l.toDate,
      totalDays: l.totalDays,
      status: l.status,
    }));
    events = upcomingEvents;
    tickets = myTickets;
    alerts = myAlerts;
    departments = deptRows
      .map((d) => ({ name: d.name, count: d._count.employees }))
      .sort((a, b) => b.count - a.count);

    const present = monthRecords.filter((r) =>
      ["PRESENT", "WORK_FROM_HOME", "LATE"].includes(r.status)
    ).length;
    const late = monthRecords.filter((r) => r.status === "LATE").length;
    const absent = monthRecords.filter((r) => r.status === "ABSENT").length;
    const leaveDays = leaveAgg._sum?.totalDays ?? 0;
    const denom = Math.max(present + absent, 1);
    const attendanceRate = Math.round((present / denom) * 100);

    stats = {
      pendingLeaves: leavePending,
      openTickets,
      pendingTasks,
      expensePending,
      openJobs,
      present,
      absent,
      late,
      leaveDays,
      attendanceRate,
    };
  }

  const metricCards = [
    {
      label: "My Leave",
      value: stats.pendingLeaves,
      hint:
        stats.pendingLeaves === 0
          ? "no pending requests"
          : "requests pending",
      href: "/dashboard/leave",
      accent: "#FFB900",
      icon: Calendar,
    },
    {
      label: "Open Tickets",
      value: stats.openTickets,
      hint: stats.openTickets === 0 ? "all resolved" : "need attention",
      href: "/dashboard/helpdesk",
      accent: "#FDF4DF",
      icon: HelpCircle,
    },
    {
      label: "Attendance Rate",
      value: `${stats.attendanceRate}%`,
      hint: "this month",
      href: "/dashboard/attendance",
      accent: "#FDF4DF",
      icon: Clock,
    },
    {
      label: "Pending Tasks",
      value: stats.pendingTasks,
      hint: "assigned to you",
      href: "/dashboard/tasks",
      accent: "#FDF4DF",
      icon: CheckSquare,
    },
  ];

  const sideStats = [
    {
      label: "My Expenses",
      value: stats.expensePending,
      href: "/dashboard/expense",
      icon: Receipt,
    },
    {
      label: "Open Tickets",
      value: stats.openTickets,
      href: "/dashboard/helpdesk",
      icon: HelpCircle,
    },
    {
      label: "My Tasks",
      value: stats.pendingTasks,
      href: "/dashboard/tasks",
      icon: CheckSquare,
    },
    {
      label: "Open Job",
      value: stats.openJobs,
      href: "/careers",
      icon: Briefcase,
    },
  ];

  return (
    <div className="emp-figma mx-auto max-w-[1588px] space-y-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight text-[var(--fig-text)]">
            {greetingForHour(now.getHours())}, {firstName}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-[var(--fig-muted)]">
            {dateLabel} — Here&apos;s an overview of your work, attendance and
            pending actions.
          </p>
        </div>
        {employeeId ? (
          <EmpFigmaClockPanel
            variant="hero"
            employeeId={employeeId}
            todayStatus={todayRec?.status ?? null}
            checkIn={todayRec?.checkIn?.toISOString() ?? null}
            checkOut={todayRec?.checkOut?.toISOString() ?? null}
            sessionDate={todayRec?.date ? todayRec.date.toISOString() : null}
            timeZone={timeZone}
          />
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {quickLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex h-[84px] items-center justify-between rounded-xl bg-white px-6 shadow-[var(--fig-shadow-soft)] transition hover:shadow-md"
          >
            <div>
              <p className="text-base font-semibold text-[var(--fig-text)]">
                {link.label}
              </p>
              <p className="text-sm text-[var(--fig-muted)]">{link.desc}</p>
            </div>
            <div
              className="flex h-[46px] w-[54px] items-center justify-center rounded-xl"
              style={{ backgroundColor: link.accent }}
            >
              <link.icon className="h-5 w-5 text-[var(--fig-text)]" />
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="rounded-xl bg-white p-5 shadow-[var(--fig-shadow-soft)] transition hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-[var(--fig-muted)]">{card.label}</p>
                <p className="mt-2 text-3xl font-semibold text-[var(--fig-text)]">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-[var(--fig-muted)]">
                  {card.hint}
                </p>
              </div>
              <div
                className="flex h-11 w-11 items-center justify-center rounded-xl"
                style={{ backgroundColor: card.accent }}
              >
                <card.icon className="h-5 w-5 text-[var(--fig-text)]" />
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="rounded-xl bg-white p-5 shadow-[var(--fig-shadow-soft)] xl:col-span-4">
          <h2 className="text-base font-semibold text-[var(--fig-text)]">
            Attendance this Month
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[
              { label: "Present", value: stats.present },
              { label: "Absent", value: stats.absent },
              { label: "Late", value: stats.late },
              { label: "Leave", value: stats.leaveDays },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-xl bg-[#F7F8FA] px-4 py-3"
              >
                <p className="text-2xl font-semibold text-[var(--fig-text)]">
                  {row.value}
                </p>
                <p className="text-sm text-[var(--fig-muted)]">{row.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-4">
          {employeeId ? (
            <EmpFigmaClockPanel
              variant="card"
              employeeId={employeeId}
              todayStatus={todayRec?.status ?? null}
              checkIn={todayRec?.checkIn?.toISOString() ?? null}
              checkOut={todayRec?.checkOut?.toISOString() ?? null}
              sessionDate={
                todayRec?.date ? todayRec.date.toISOString() : null
              }
              timeZone={timeZone}
            />
          ) : (
            <div className="rounded-xl bg-white p-5 shadow-[var(--fig-shadow-soft)]">
              <p className="text-sm text-[var(--fig-muted)]">
                Link an employee profile to clock in.
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 xl:col-span-4">
          {sideStats.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="rounded-xl bg-white p-4 shadow-[var(--fig-shadow-soft)] transition hover:shadow-md"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--fig-nav-active)]">
                <item.icon className="h-5 w-5 text-[var(--fig-text)]" />
              </div>
              <p className="text-2xl font-semibold text-[var(--fig-text)]">
                {item.value}
              </p>
              <p className="text-sm text-[var(--fig-muted)]">{item.label}</p>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-xl bg-white p-5 shadow-[var(--fig-shadow-soft)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--fig-text)]">
              Upcoming Events
            </h2>
            <Link
              href="/dashboard/alerts"
              className="text-sm text-[var(--fig-muted)] hover:text-[var(--fig-text)]"
            >
              See All
            </Link>
          </div>
          <div className="space-y-3">
            {events.length === 0 ? (
              <p className="text-sm text-[var(--fig-muted)]">No upcoming events.</p>
            ) : (
              events.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-[#F0F0F0] px-3 py-3"
                >
                  <p className="font-medium text-[var(--fig-text)]">{ev.title}</p>
                  <p className="mt-1 text-xs text-[var(--fig-muted)]">
                    {ev.scheduledAt.toLocaleString("en-PK", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {ev.venue ? ` · ${ev.venue}` : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-[var(--fig-shadow-soft)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--fig-text)]">
              Help Desk Tickets
            </h2>
            <Link
              href="/dashboard/helpdesk"
              className="text-sm text-[var(--fig-muted)] hover:text-[var(--fig-text)]"
            >
              See All
            </Link>
          </div>
          <div className="space-y-3">
            {tickets.length === 0 ? (
              <p className="text-sm text-[var(--fig-muted)]">No tickets yet.</p>
            ) : (
              tickets.map((t) => (
                <Link
                  key={t.id}
                  href={`/dashboard/helpdesk/${t.id}`}
                  className="block rounded-xl border border-[#F0F0F0] px-3 py-3 hover:bg-[#F7F8FA]"
                >
                  <p className="font-medium text-[var(--fig-text)]">{t.title}</p>
                  <p className="mt-1 text-xs text-[var(--fig-muted)]">
                    {t.status.replace(/_/g, " ")} · {t.priority}
                  </p>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-[var(--fig-shadow-soft)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--fig-text)]">
              <Bell className="h-4 w-4" /> Alerts
            </h2>
            <Link
              href="/dashboard/alerts"
              className="text-sm text-[var(--fig-muted)] hover:text-[var(--fig-text)]"
            >
              See All
            </Link>
          </div>
          <div className="space-y-3">
            {alerts.length === 0 ? (
              <p className="text-sm text-[var(--fig-muted)]">No alerts.</p>
            ) : (
              alerts.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-[#F0F0F0] px-3 py-3"
                >
                  <p className="font-medium text-[var(--fig-text)]">{a.title}</p>
                  <p className="mt-1 text-xs text-[var(--fig-muted)]">{a.type}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl bg-white p-5 shadow-[var(--fig-shadow-soft)]">
          <h2 className="text-base font-semibold text-[var(--fig-text)]">
            Headcount by Department
          </h2>
          <p className="mt-1 text-sm text-[var(--fig-muted)]">
            Total across teams
          </p>
          <div className="mt-4 space-y-3">
            {departments.length === 0 ? (
              <p className="text-sm text-[var(--fig-muted)]">No department data.</p>
            ) : (
              departments.map((d) => (
                <div
                  key={d.name}
                  className="flex items-center justify-between rounded-xl bg-[#F7F8FA] px-4 py-3"
                >
                  <span className="text-sm font-medium text-[var(--fig-text)]">
                    {d.name}
                  </span>
                  <span className="text-sm font-semibold text-[var(--fig-text)]">
                    {d.count}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl bg-white p-5 shadow-[var(--fig-shadow-soft)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--fig-text)]">
              My Leave
            </h2>
            <Link
              href="/dashboard/leave"
              className="inline-flex items-center gap-1 text-sm text-[var(--fig-muted)] hover:text-[var(--fig-text)]"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-3">
            {recentLeaves.length === 0 ? (
              <p className="text-sm text-[var(--fig-muted)]">No leave requests.</p>
            ) : (
              recentLeaves.map((leave) => (
                <div
                  key={leave.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#F0F0F0] px-3 py-3"
                >
                  <div>
                    <p className="font-medium text-[var(--fig-text)]">
                      {leave.leaveTypeName}
                    </p>
                    <p className="mt-1 text-xs text-[var(--fig-muted)]">
                      {formatDate(leave.fromDate)} → {formatDate(leave.toDate)} ·{" "}
                      {leave.totalDays} day{leave.totalDays === 1 ? "" : "s"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                      leave.status === "APPROVED"
                        ? "bg-emerald-50 text-emerald-700"
                        : leave.status === "PENDING"
                          ? "bg-[var(--fig-nav-active)] text-[var(--fig-text)]"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {leave.status.charAt(0) +
                      leave.status.slice(1).toLowerCase()}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
