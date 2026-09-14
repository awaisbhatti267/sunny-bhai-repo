import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { loadHrPendingExtras } from "@/lib/pending-approvals";
import {
  companyTenantWhere,
  employeeTenantWhere,
  viaEmployee,
} from "@/lib/tenant";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfToday() {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
}

export type DashStats = {
  totalEmployees: number;
  activeEmployees: number;
  pendingLeaves: number;
  openTickets: number;
  openJobs: number;
  todayAttendance: number;
  pendingTasks: number;
  expensePending: number;
  profilePending: number;
  payslipPending: number;
  regularizationPending: number;
  travelPending: number;
  payroll: number;
  attendanceRate: number;
};

async function loadDashStats(companyId: string, employeeId?: string | null): Promise<DashStats> {
  const emp = employeeTenantWhere(companyId);
  const viaEmp = viaEmployee(companyId);
  const co = companyTenantWhere(companyId);
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const [
    totalEmployees,
    activeEmployees,
    pendingLeaves,
    openTickets,
    openJobs,
    todayAttendance,
    pendingTasks,
    expensePending,
    payrollMonth,
    extras,
  ] = await Promise.all([
    db.employee.count({ where: emp }),
    db.employee.count({ where: { ...emp, status: "ACTIVE" } }),
    db.leaveRequest.count({ where: { status: "PENDING", ...viaEmp } }),
    db.ticket.count({
      where: { status: { in: ["OPEN", "IN_PROGRESS"] }, ...viaEmp },
    }),
    db.jobPosting.count({ where: { status: "OPEN", department: co } }),
    db.attendance.count({
      where: {
        date: { gte: startOfToday(), lte: endOfToday() },
        ...viaEmp,
      },
    }),
    db.task.count({
      where: {
        status: { in: ["TODO", "IN_PROGRESS", "REVIEW"] },
        ...(employeeId ? { assigneeId: employeeId } : { assignee: emp }),
      },
    }),
    db.expenseClaim.count({ where: { status: "PENDING", ...viaEmp } }),
    db.payrollRecord.aggregate({
      _sum: { netPay: true },
      where: {
        month,
        year,
        status: { in: ["PROCESSED", "PAID"] },
        ...viaEmp,
      },
    }),
    loadHrPendingExtras(companyId),
  ]);

  const payroll = payrollMonth._sum.netPay ?? 0;
  const attendanceRate =
    totalEmployees > 0
      ? Math.round((todayAttendance / Math.max(activeEmployees, 1)) * 100)
      : 0;

  return {
    totalEmployees,
    activeEmployees,
    pendingLeaves,
    openTickets,
    openJobs,
    todayAttendance,
    pendingTasks,
    expensePending,
    profilePending: extras.profilePending,
    payslipPending: extras.payslipPending,
    regularizationPending: extras.regularizationPending,
    travelPending: extras.travelPending,
    payroll,
    attendanceRate,
  };
}

/** 60s tagged cache — invalidated when related modules mutate. */
export function getCachedDashStats(companyId: string, employeeId?: string | null) {
  return unstable_cache(
    () => loadDashStats(companyId, employeeId),
    ["dash-stats", companyId, employeeId ?? "company"],
    {
      revalidate: 60,
      tags: [
        "dash-stats",
        "employees",
        "leave",
        "tickets",
        "tasks",
        "recruitment",
        "payroll",
        "expense",
        "attendance",
        "travel",
        "settings",
      ],
    }
  )();
}
