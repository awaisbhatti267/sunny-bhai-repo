import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { companyTenantWhere, employeeTenantWhere, viaEmployee } from "@/lib/tenant";
import { EXPORT_MODULE_ROLES, HR_ROLES, hasAnyRole } from "@/lib/rbac";
import { parseQuery, serverError } from "@/lib/validate";
import { exportQuerySchema } from "@/lib/validators";

function toCSV(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    if (v == null) return "";
    const s = String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  return [headers, ...rows].map(row => row.map(esc).join(",")).join("\n");
}

function fmt(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-PK", { year: "numeric", month: "2-digit", day: "2-digit" });
}

function dateRange(from?: string | null, to?: string | null) {
  const gte = from ? new Date(from) : undefined;
  const lte = to ? (() => { const d = new Date(to); d.setHours(23, 59, 59, 999); return d; })() : undefined;
  if (!gte && !lte) return undefined;
  return { ...(gte ? { gte } : {}), ...(lte ? { lte } : {}) };
}

export async function GET(req: NextRequest) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const q = parseQuery(req.nextUrl.searchParams, exportQuerySchema);
  if (!q.ok) return q.error;
  const { module, month, year, employeeId } = q.data;
  // Default last 90 days when no range — avoids unbounded export scans
  let from = q.data.from;
  let to = q.data.to;
  if (!from && !to && module !== "employees") {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 90);
    from = start.toISOString().slice(0, 10);
    to = end.toISOString().slice(0, 10);
  }

  const allowed = EXPORT_MODULE_ROLES[module] ?? HR_ROLES;
  const roleErr = await requireRoles(tenant, [...allowed]);
  if (roleErr) return roleErr;

  const cid = tenant.companyId;
  const empW = employeeTenantWhere(cid);
  const viaEmp = viaEmployee(cid);
  const coW = companyTenantWhere(cid);

  const dr = dateRange(from, to);

  let csv = "";
  let filename = module;

  try {
    switch (module) {
      case "attendance": {
        const rows = await db.attendance.findMany({
          where: { ...(dr ? { date: dr } : {}), ...viaEmp, ...(employeeId ? { employeeId } : {}) },
          include: { employee: { include: { department: true } } },
          orderBy: { date: "desc" },
          take: 5000,
        });

        // When employee is selected, add summary stats at top
        let csvContent = "";
        if (employeeId && dr) {
          // Count weekdays (Mon-Fri) in the range
          let weekdayCount = 0;
          const cursor = new Date(dr.gte ?? new Date("2000-01-01"));
          const endDate = new Date(dr.lte ?? new Date());
          while (cursor <= endDate) {
            const dayOfWeek = cursor.getDay();
            if (dayOfWeek >= 1 && dayOfWeek <= 5) weekdayCount++;
            cursor.setDate(cursor.getDate() + 1);
          }

          // Count statuses
          const statusCount = Object.fromEntries(
            rows.reduce((acc, r) => {
              const key = r.status;
              acc.set(key, (acc.get(key) ?? 0) + 1);
              return acc;
            }, new Map<string, number>())
          );

          const present = (statusCount["PRESENT"] ?? 0) + (statusCount["LATE"] ?? 0);
          const absent = weekdayCount - present;
          const late = statusCount["LATE"] ?? 0;

          // Add summary section
          csvContent = toCSV(
            ["Summary Statistics"],
            [
              ["Total Active Days", weekdayCount],
              ["Present", present],
              ["Absent", absent],
              ["Late", late],
              [],
              [],
            ]
          ) + "\n";
        }

        csv = csvContent + toCSV(
          ["Date", "Emp Code", "Employee", "Department", "Check In", "Check Out", "Work Hours", "Overtime", "Status"],
          rows.map(r => [
            fmt(r.date), r.employee.empCode,
            `${r.employee.firstName} ${r.employee.lastName}`, r.employee.department.name,
            r.checkIn ? new Date(r.checkIn).toLocaleTimeString() : "",
            r.checkOut ? new Date(r.checkOut).toLocaleTimeString() : "",
            r.workHours?.toFixed(2) ?? "", r.overtime?.toFixed(2) ?? "", r.status,
          ])
        );
        break;
      }

      case "leave": {
        const rows = await db.leaveRequest.findMany({
          where: { ...(dr ? { createdAt: dr } : {}), ...viaEmp, ...(employeeId ? { employeeId } : {}) },
          include: { employee: { include: { department: true } }, leaveType: true },
          orderBy: { createdAt: "desc" },
          take: 5000,
        });
        csv = toCSV(
          ["Employee", "Emp Code", "Department", "Leave Type", "From", "To", "Days", "Status", "Reason", "Applied On"],
          rows.map(r => [
            `${r.employee.firstName} ${r.employee.lastName}`, r.employee.empCode,
            r.employee.department.name, r.leaveType.name,
            fmt(r.fromDate), fmt(r.toDate), r.totalDays, r.status,
            r.reason ?? "", fmt(r.createdAt),
          ])
        );
        break;
      }

      case "payroll": {
        const rows = await db.payrollRecord.findMany({
          where: {
            ...viaEmp,
            ...(month ? { month: parseInt(month) } : {}),
            ...(year ? { year: parseInt(year) } : {}),
          },
          include: { employee: { include: { department: true, position: true } } },
          orderBy: { employee: { firstName: "asc" } },
          take: 5000,
        });
        csv = toCSV(
          ["Emp Code", "Employee", "Department", "Position", "Month", "Year", "Basic Salary", "Allowances", "Overtime", "Deductions", "Tax", "Net Pay", "Status"],
          rows.map(r => [
            r.employee.empCode, `${r.employee.firstName} ${r.employee.lastName}`,
            r.employee.department.name, r.employee.position.title,
            r.month, r.year, r.basicSalary, r.allowances, r.overtime,
            r.deductions, r.tax, r.netPay, r.status,
          ])
        );
        filename = `payroll_${month ?? "all"}_${year ?? "all"}`;
        break;
      }

      case "employees": {
        const canSeeInactive = hasAnyRole(tenant.role, HR_ROLES);
        const rows = await db.employee.findMany({
          where: {
            ...(dr ? { joiningDate: dr } : {}),
            ...empW,
            ...(canSeeInactive
              ? {}
              : { status: { notIn: ["INACTIVE", "TERMINATED"] } }),
          },
          include: { department: true, position: true },
          orderBy: { joiningDate: "desc" },
          take: 5000,
        });
        rows.sort((a, b) => {
          const rank = (s: string) =>
            s === "INACTIVE" || s === "TERMINATED" ? 1 : 0;
          return rank(a.status) - rank(b.status);
        });
        csv = toCSV(
          ["Emp Code", "First Name", "Last Name", "Email", "Phone", "Department", "Position", "Employment Type", "Status", "Joining Date", "Confirmation Date", "City", "Country"],
          rows.map(r => [
            r.empCode, r.firstName, r.lastName, r.email, r.phone ?? "",
            r.department.name, r.position.title, r.employmentType, r.status,
            fmt(r.joiningDate), fmt(r.confirmationDate), r.city ?? "", r.country ?? "",
          ])
        );
        break;
      }

      case "tasks": {
        const rows = await db.task.findMany({
          where: { ...(dr ? { createdAt: dr } : {}), assignee: empW },
          include: {
            assignee: { select: { firstName: true, lastName: true, department: true } },
            assigner: { select: { firstName: true, lastName: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 5000,
        });
        csv = toCSV(
          ["Title", "Category", "Priority", "Status", "Assignee", "Department", "Assigned By", "Due Date", "Created"],
          rows.map(r => [
            r.title, r.category ?? "", r.priority, r.status,
            r.assignee ? `${r.assignee.firstName} ${r.assignee.lastName}` : "",
            r.assignee?.department?.name ?? "",
            r.assigner ? `${r.assigner.firstName} ${r.assigner.lastName}` : "",
            fmt(r.dueDate), fmt(r.createdAt),
          ])
        );
        break;
      }

      case "recruitment": {
        const rows = await db.application.findMany({
          where: { ...(dr ? { appliedAt: dr } : {}), jobPosting: { department: coW } },
          include: { jobPosting: { include: { department: true } } },
          orderBy: { appliedAt: "desc" },
          take: 5000,
        });
        csv = toCSV(
          ["Candidate Name", "Email", "Position", "Department", "Status", "Applied On"],
          rows.map(r => [
            r.candidateName, r.candidateEmail,
            r.jobPosting.title, r.jobPosting.department.name, r.status,
            fmt(r.appliedAt),
          ])
        );
        break;
      }

      case "training": {
        const rows = await db.employeeTraining.findMany({
          where: { ...(dr ? { createdAt: dr } : {}), ...viaEmp },
          include: { employee: { include: { department: true } }, course: true },
          orderBy: { createdAt: "desc" },
          take: 5000,
        });
        csv = toCSV(
          ["Employee", "Emp Code", "Department", "Course", "Category", "Mode", "Duration (h)", "Status", "Enrolled On", "Score"],
          rows.map(r => [
            `${r.employee.firstName} ${r.employee.lastName}`, r.employee.empCode,
            r.employee.department.name, r.course.title, r.course.category,
            r.course.mode, r.course.duration, r.status, fmt(r.createdAt), r.score ?? "",
          ])
        );
        break;
      }

      case "performance": {
        const rows = await db.performanceReview.findMany({
          where: { ...(dr ? { createdAt: dr } : {}), ...viaEmp },
          include: { employee: { include: { department: true, position: true } } },
          orderBy: { createdAt: "desc" },
          take: 5000,
        });
        csv = toCSV(
          ["Employee", "Emp Code", "Department", "Position", "Period", "Type", "KPI Score", "Overall Score", "Rating", "Status", "Review Date"],
          rows.map(r => [
            `${r.employee.firstName} ${r.employee.lastName}`, r.employee.empCode,
            r.employee.department.name, r.employee.position.title,
            r.period, r.type, r.kpiScore ?? "", r.overallScore ?? "", r.rating ?? "",
            r.status, fmt(r.createdAt),
          ])
        );
        break;
      }

      case "expense": {
        const rows = await db.expenseClaim.findMany({
          where: { ...(dr ? { claimDate: dr } : {}), ...viaEmp },
          include: { employee: { include: { department: true } } },
          orderBy: { claimDate: "desc" },
          take: 5000,
        });
        csv = toCSV(
          ["Employee", "Emp Code", "Department", "Category", "Title", "Amount", "Currency", "Claim Date", "Status", "Paid At"],
          rows.map(r => [
            `${r.employee.firstName} ${r.employee.lastName}`, r.employee.empCode,
            r.employee.department.name, r.category, r.title, r.amount, r.currency,
            fmt(r.claimDate), r.status, fmt(r.paidAt),
          ])
        );
        break;
      }

      case "travel": {
        const rows = await db.travelRequest.findMany({
          where: { ...(dr ? { createdAt: dr } : {}), ...viaEmp },
          include: { employee: { include: { department: true } } },
          orderBy: { createdAt: "desc" },
          take: 5000,
        });
        csv = toCSV(
          ["Employee", "Emp Code", "Department", "Destination", "Purpose", "Departure", "Return", "Transport", "Est. Cost", "Status"],
          rows.map(r => [
            `${r.employee.firstName} ${r.employee.lastName}`, r.employee.empCode,
            r.employee.department.name, r.destination, r.purpose ?? "",
            fmt(r.departureDate), fmt(r.returnDate), r.transport ?? "",
            r.estimatedCost ?? "", r.status,
          ])
        );
        break;
      }

      case "separation": {
        const rows = await db.exitRecord.findMany({
          where: { ...(dr ? { lastWorkingDate: dr } : {}), ...viaEmp },
          include: { employee: { include: { department: true, position: true } } },
          orderBy: { lastWorkingDate: "desc" },
          take: 5000,
        });
        csv = toCSV(
          ["Employee", "Emp Code", "Department", "Position", "Separation Type", "Last Working Day", "Reason", "Clearance", "Settlement", "Status"],
          rows.map(r => [
            `${r.employee.firstName} ${r.employee.lastName}`, r.employee.empCode,
            r.employee.department.name, r.employee.position.title,
            r.separationType ?? "", fmt(r.lastWorkingDate), r.reason ?? "",
            r.clearanceStatus, r.settlementStatus ?? "", r.status,
          ])
        );
        break;
      }

      case "hr-letters": {
        const rows = await db.hRLetter.findMany({
          where: { ...(dr ? { issuedAt: dr } : {}), ...viaEmp },
          include: { employee: { include: { department: true } } },
          orderBy: { issuedAt: "desc" },
          take: 5000,
        });
        csv = toCSV(
          ["Type", "Employee", "Emp Code", "Department", "Subject", "Issued Date", "Expiry Date"],
          rows.map(r => [
            r.type, `${r.employee.firstName} ${r.employee.lastName}`, r.employee.empCode,
            r.employee.department.name, r.subject,
            fmt(r.issuedAt), fmt(r.expiryDate),
          ])
        );
        break;
      }

      case "alerts": {
        const rows = await db.alert.findMany({
          where: { ...(dr ? { scheduledAt: dr } : {}), ...coW },
          orderBy: { scheduledAt: "asc" },
          take: 5000,
        });
        csv = toCSV(
          ["Title", "Type", "Message", "Target Role", "Scheduled At", "Status", "Sent At"],
          rows.map(r => [
            r.title, r.type, r.message, r.targetRole,
            fmt(r.scheduledAt), r.isSent ? "Sent" : "Pending", fmt(r.sentAt),
          ])
        );
        break;
      }

      default:
        return apiError("Unknown module", 400, "VALIDATION");
    }

    const rangeLabel = from && to ? `_${from}_to_${to}` : from ? `_from_${from}` : "";
    const downloadName = `${filename}${rangeLabel}_${new Date().toISOString().split("T")[0]}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${downloadName}"`,
      },
    });
  } catch (err) {
    return serverError("export", err, "Export failed");
  }
}
