import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import {
  companyTenantWhere,
  employeeTenantWhere,
  viaEmployee,
} from "@/lib/tenant";

async function loadReportsRaw(
  companyId: string,
  from: string | null,
  to: string | null
) {
  const empW = employeeTenantWhere(companyId);
  const viaEmp = viaEmployee(companyId);
  const coW = companyTenantWhere(companyId);

  const dr =
    from || to
      ? {
          gte: from ? new Date(from) : new Date("2000-01-01"),
          lte: to
            ? (() => {
                const d = new Date(to);
                d.setHours(23, 59, 59, 999);
                return d;
              })()
            : new Date(),
        }
      : undefined;

  const [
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
  ] = await Promise.all([
    db.employee.count({
      where: { ...(dr ? { joiningDate: dr } : {}), ...empW },
    }),
    db.employee.groupBy({ by: ["departmentId"], where: empW, _count: true }),
    db.employee.groupBy({ by: ["status"], where: empW, _count: true }),
    db.employee.groupBy({ by: ["employmentType"], where: empW, _count: true }),
    db.payrollRecord.aggregate({
      where: { ...(dr ? { createdAt: dr } : {}), ...viaEmp },
      _sum: { netPay: true, basicSalary: true, deductions: true, tax: true },
      _count: true,
    }),
    db.leaveRequest.groupBy({
      by: ["status"],
      where: { ...(dr ? { createdAt: dr } : {}), ...viaEmp },
      _count: true,
    }),
    db.attendance.groupBy({
      by: ["status"],
      where: { ...(dr ? { date: dr } : {}), ...viaEmp },
      _count: true,
    }),
    db.expenseClaim.aggregate({
      where: { ...(dr ? { claimDate: dr } : {}), ...viaEmp },
      _sum: { amount: true },
      _count: true,
    }),
    db.travelRequest.count({
      where: { ...(dr ? { createdAt: dr } : {}), ...viaEmp },
    }),
    db.task.groupBy({
      by: ["status"],
      where: { ...(dr ? { createdAt: dr } : {}), assignee: empW },
      _count: true,
    }),
    db.performanceReview.aggregate({
      where: { ...(dr ? { createdAt: dr } : {}), ...viaEmp },
      _avg: { overallScore: true },
      _count: true,
    }),
    db.employeeTraining.count({
      where: { ...(dr ? { createdAt: dr } : {}), ...viaEmp },
    }),
    db.exitRecord.count({
      where: { ...(dr ? { lastWorkingDate: dr } : {}), ...viaEmp },
    }),
    db.hRLetter.count({
      where: { ...(dr ? { issuedAt: dr } : {}), ...viaEmp },
    }),
    db.alert.count({
      where: { ...(dr ? { scheduledAt: dr } : {}), ...coW },
    }),
    db.application.count({
      where: {
        ...(dr ? { appliedAt: dr } : {}),
        jobPosting: { department: coW },
      },
    }),
    db.employee.findMany({
      where: { ...(dr ? { joiningDate: dr } : {}), ...empW },
      select: {
        id: true,
        empCode: true,
        firstName: true,
        lastName: true,
        joiningDate: true,
        department: { select: { name: true } },
        position: { select: { title: true } },
      },
      orderBy: { joiningDate: "desc" },
      take: 10,
    }),
    db.department.findMany({
      where: coW,
      select: { id: true, name: true },
    }),
  ]);

  return {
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
  };
}

/** Cache report aggregates ~2 min per company + date range (heavy 18-query page). */
export function getCachedReports(
  companyId: string,
  from?: string,
  to?: string
) {
  const fromKey = from ?? "";
  const toKey = to ?? "";
  return unstable_cache(
    () => loadReportsRaw(companyId, from ?? null, to ?? null),
    ["reports-v2", companyId, fromKey, toKey],
    { revalidate: 120, tags: ["reports"] }
  )();
}
