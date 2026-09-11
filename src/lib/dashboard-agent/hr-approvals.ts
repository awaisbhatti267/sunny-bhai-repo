import { db } from "@/lib/db";
import { employeeTenantWhere, viaEmployee } from "@/lib/tenant";
import { getLeaveBalance } from "@/lib/hr-rules";
import { applyRegularizationApproval } from "@/lib/attendance-regularization";
import { hasAnyRole, APPROVER_ROLES, HR_ROLES } from "@/lib/rbac";
import { formatCurrency } from "@/lib/utils";
import { toLocalDateKey } from "@/lib/dates";
import type { Prisma } from "@prisma/client";
import type { AgentContext, ToolOutcome } from "./types";
import { parseEmpCode, parsePersonQuery } from "./parse";

function canApprove(ctx: AgentContext) {
  return hasAnyRole(ctx.role, [...APPROVER_ROLES, "FINANCE"]);
}

export function nameWhere(q: string): Prisma.EmployeeWhereInput {
  const raw = q.trim();
  const code = parseEmpCode(raw);
  if (code) {
    const compact = code.replace("-", "");
    return {
      OR: [
        { empCode: { equals: code, mode: "insensitive" } },
        { empCode: { equals: compact, mode: "insensitive" } },
        { empCode: { contains: code, mode: "insensitive" } },
      ],
    };
  }
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return {
      AND: [
        { firstName: { contains: parts[0], mode: "insensitive" } },
        { lastName: { contains: parts.slice(1).join(" "), mode: "insensitive" } },
      ],
    };
  }
  return {
    OR: [
      { firstName: { contains: raw, mode: "insensitive" } },
      { lastName: { contains: raw, mode: "insensitive" } },
      { empCode: { contains: raw, mode: "insensitive" } },
    ],
  };
}

export function label(p: { firstName: string; lastName: string; empCode: string }) {
  return `${p.firstName} ${p.lastName} (${p.empCode})`;
}

function decisionOf(args: Record<string, unknown>, fallback: string) {
  const raw = String(args.decision ?? args.status ?? fallback).toUpperCase();
  return raw === "REJECTED" ? "REJECTED" : "APPROVED";
}

export async function pendingInbox(ctx: AgentContext): Promise<ToolOutcome> {
  if (ctx.graphKind !== "hr" && ctx.graphKind !== "admin") {
    return { ok: false, text: "Pending queues are for HR." };
  }
  const via = viaEmployee(ctx.companyId);
  const [leave, expense, travel, regular, payslip, tickets, profile] =
    await Promise.all([
      db.leaveRequest.count({ where: { status: "PENDING", ...via } }),
      db.expenseClaim.count({ where: { status: "PENDING", ...via } }),
      db.travelRequest.count({ where: { status: "PENDING", ...via } }),
      db.attendanceRegularizationRequest.count({
        where: { status: "PENDING", companyId: ctx.companyId },
      }),
      db.payslipRequest.count({
        where: { status: "PENDING", companyId: ctx.companyId },
      }),
      db.ticket.count({
        where: { status: { in: ["OPEN", "IN_PROGRESS"] }, ...via },
      }),
      db.profileChangeRequest.count({
        where: { status: "PENDING", companyId: ctx.companyId },
      }),
    ]);
  const parts: string[] = [];
  if (leave) parts.push(`${leave} leave`);
  if (regular) parts.push(`${regular} attendance fixes`);
  if (expense) parts.push(`${expense} expenses`);
  if (travel) parts.push(`${travel} travel`);
  if (payslip) parts.push(`${payslip} payslip requests`);
  if (tickets) parts.push(`${tickets} tickets`);
  if (profile) parts.push(`${profile} profile changes`);
  if (parts.length === 0) {
    return { ok: true, text: "Nothing pending in leave, tickets, expenses, travel, payslip, or profile queues." };
  }
  return { ok: true, text: `Pending: ${parts.join(", ")}.` };
}

async function resolveLeave(ctx: AgentContext, args: Record<string, unknown>) {
  const id = String(args.id ?? "");
  if (id) {
    return db.leaveRequest.findFirst({
      where: { id, status: "PENDING", ...viaEmployee(ctx.companyId) },
      select: {
        id: true,
        totalDays: true,
        fromDate: true,
        toDate: true,
        employeeId: true,
        leaveTypeId: true,
        employee: { select: { firstName: true, lastName: true, empCode: true } },
        leaveType: { select: { name: true, isPaid: true } },
      },
    });
  }
  const q = String(args.name ?? parsePersonQuery(String(args.q ?? "")));
  if (q.length < 2) return "need-name" as const;
  const rows = await db.leaveRequest.findMany({
    where: {
      status: "PENDING",
      employee: {
        ...employeeTenantWhere(ctx.companyId),
        ...nameWhere(q),
      },
    },
    take: 5,
    select: {
      id: true,
      totalDays: true,
      fromDate: true,
      toDate: true,
      employeeId: true,
      leaveTypeId: true,
      employee: { select: { firstName: true, lastName: true, empCode: true } },
      leaveType: { select: { name: true, isPaid: true } },
    },
  });
  if (rows.length === 0) return null;
  if (rows.length > 1) return rows;
  return rows[0];
}

export async function previewDecideLeave(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canApprove(ctx)) {
    return { ok: false, text: "You cannot approve leave." };
  }
  const decision = decisionOf(args, "APPROVED");
  const found = await resolveLeave(ctx, args);
  if (found === "need-name") {
    return { ok: false, text: "Whose leave? Example: Approve Ali Raza leave." };
  }
  if (!found) {
    return { ok: true, text: "No pending leave matched that name." };
  }
  if (Array.isArray(found)) {
    return {
      ok: true,
      text: `More than one pending leave. Be specific: ${found
        .map(
          (r) =>
            `${label(r.employee)} ${r.leaveType.name} ${toLocalDateKey(r.fromDate)}`
        )
        .join("; ")}.`,
    };
  }
  const preview = `${decision === "APPROVED" ? "Approve" : "Reject"} ${label(found.employee)} ${found.leaveType.name} ${toLocalDateKey(found.fromDate)} → ${toLocalDateKey(found.toDate)} (${found.totalDays}d).`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "decide_leave",
      args: { id: found.id, decision },
      preview,
    },
  };
}

export async function executeDecideLeave(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canApprove(ctx)) {
    return { ok: false, text: "You cannot approve leave." };
  }
  const id = String(args.id ?? "");
  const decision = decisionOf(args, "APPROVED");
  const existing = await db.leaveRequest.findFirst({
    where: { id, status: "PENDING", ...viaEmployee(ctx.companyId) },
    include: { leaveType: { select: { isPaid: true, name: true } }, employee: { select: { firstName: true, lastName: true } } },
  });
  if (!existing) return { ok: false, text: "That leave request is no longer pending." };

  if (decision === "APPROVED" && existing.leaveType.isPaid) {
    const bal = await getLeaveBalance({
      employeeId: existing.employeeId,
      leaveTypeId: existing.leaveTypeId,
    });
    if (bal.remaining < existing.totalDays) {
      return {
        ok: false,
        text: `Not enough ${existing.leaveType.name} balance to approve as paid (${bal.remaining} left).`,
      };
    }
  }

  await db.leaveRequest.update({
    where: { id },
    data: {
      status: decision,
      approvedById: ctx.userId,
      approvedAt: new Date(),
      approvedPayImpact:
        decision === "APPROVED"
          ? existing.leaveType.isPaid
            ? "PAID"
            : "UNPAID"
          : undefined,
    },
  });
  const { revalidateModule } = await import("@/lib/revalidate");
  revalidateModule("leave");
  return {
    ok: true,
    text: `${existing.employee.firstName}'s leave is ${decision.toLowerCase()}.`,
  };
}

export async function previewDecideRegularization(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, [...HR_ROLES, ...APPROVER_ROLES, "FINANCE"])) {
    return { ok: false, text: "You cannot review attendance fixes." };
  }
  const decision = decisionOf(args, "APPROVED");
  const q = String(args.name ?? parsePersonQuery(String(args.q ?? "")));
  const id = String(args.id ?? "");
  const row = id
    ? await db.attendanceRegularizationRequest.findFirst({
        where: { id, status: "PENDING", companyId: ctx.companyId },
        include: { employee: { select: { firstName: true, lastName: true, empCode: true } } },
      })
    : null;
  const rows = row
    ? [row]
    : q.length < 2
      ? []
      : await db.attendanceRegularizationRequest.findMany({
          where: {
            status: "PENDING",
            companyId: ctx.companyId,
            employee: { ...employeeTenantWhere(ctx.companyId), ...nameWhere(q) },
          },
          take: 5,
          include: { employee: { select: { firstName: true, lastName: true, empCode: true } } },
        });
  if (q.length < 2 && !id) {
    return { ok: false, text: "Whose attendance fix? Example: Approve Ali missed punch." };
  }
  if (rows.length === 0) {
    return { ok: true, text: "No pending attendance fix matched." };
  }
  if (rows.length > 1) {
    return {
      ok: true,
      text: `More than one fix: ${rows.map((r) => `${label(r.employee)} ${toLocalDateKey(r.date)}`).join("; ")}.`,
    };
  }
  const r = rows[0];
  const preview = `${decision === "APPROVED" ? "Approve" : "Reject"} attendance fix for ${label(r.employee)} on ${toLocalDateKey(r.date)}.`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "decide_regularization",
      args: { id: r.id, decision },
      preview,
    },
  };
}

export async function executeDecideRegularization(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, [...HR_ROLES, ...APPROVER_ROLES, "FINANCE"])) {
    return { ok: false, text: "You cannot review attendance fixes." };
  }
  const id = String(args.id ?? "");
  const decision = decisionOf(args, "APPROVED");
  const existing = await db.attendanceRegularizationRequest.findFirst({
    where: { id, status: "PENDING", companyId: ctx.companyId },
  });
  if (!existing) return { ok: false, text: "That attendance fix is no longer pending." };

  await db.attendanceRegularizationRequest.update({
    where: { id },
    data: {
      status: decision,
      reviewerUserId: ctx.userId,
      reviewedAt: new Date(),
    },
  });
  if (decision === "APPROVED") {
    await applyRegularizationApproval(id);
  }
  const { revalidateModule } = await import("@/lib/revalidate");
  revalidateModule("attendance", [
    "/dashboard/attendance",
    "/dashboard/attendance/regularization",
    "/dashboard/attendance/physical",
  ]);
  return { ok: true, text: `Attendance fix is ${decision.toLowerCase()}.` };
}

export async function previewDecideExpense(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canApprove(ctx)) return { ok: false, text: "You cannot review expenses." };
  const decision = decisionOf(args, "APPROVED");
  const q = String(args.name ?? parsePersonQuery(String(args.q ?? "")));
  const id = String(args.id ?? "");
  const rows = id
    ? await db.expenseClaim.findMany({
        where: { id, status: "PENDING", ...viaEmployee(ctx.companyId) },
        take: 1,
        include: { employee: { select: { firstName: true, lastName: true, empCode: true } } },
      })
    : q.length < 2
      ? []
      : await db.expenseClaim.findMany({
          where: {
            status: "PENDING",
            employee: { ...employeeTenantWhere(ctx.companyId), ...nameWhere(q) },
          },
          take: 5,
          include: { employee: { select: { firstName: true, lastName: true, empCode: true } } },
        });
  if (!id && q.length < 2) {
    return { ok: false, text: "Whose expense? Example: Approve Ali expense." };
  }
  if (rows.length === 0) return { ok: true, text: "No pending expense matched." };
  if (rows.length > 1) {
    return {
      ok: true,
      text: `More than one claim: ${rows
        .map((r) => `${label(r.employee)} ${formatCurrency(r.amount)} ${r.title}`)
        .join("; ")}.`,
    };
  }
  const r = rows[0];
  const preview = `${decision === "APPROVED" ? "Approve" : "Reject"} ${label(r.employee)} expense “${r.title}” ${formatCurrency(r.amount)}.`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: { tool: "decide_expense", args: { id: r.id, decision }, preview },
  };
}

export async function executeDecideExpense(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canApprove(ctx)) return { ok: false, text: "You cannot review expenses." };
  const id = String(args.id ?? "");
  const decision = decisionOf(args, "APPROVED");
  const existing = await db.expenseClaim.findFirst({
    where: { id, status: "PENDING", ...viaEmployee(ctx.companyId) },
  });
  if (!existing) return { ok: false, text: "That expense is no longer pending." };
  await db.expenseClaim.update({
    where: { id },
    data: {
      status: decision,
      approvedById: ctx.userId,
      approvedAt: new Date(),
    },
  });
  const { revalidateModule } = await import("@/lib/revalidate");
  revalidateModule("expense");
  return { ok: true, text: `Expense is ${decision.toLowerCase()}.` };
}

export async function previewDecideTravel(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, APPROVER_ROLES)) {
    return { ok: false, text: "You cannot review travel." };
  }
  const decision = decisionOf(args, "APPROVED");
  const q = String(args.name ?? parsePersonQuery(String(args.q ?? "")));
  const id = String(args.id ?? "");
  const rows = id
    ? await db.travelRequest.findMany({
        where: { id, status: "PENDING", ...viaEmployee(ctx.companyId) },
        take: 1,
        include: { employee: { select: { firstName: true, lastName: true, empCode: true } } },
      })
    : q.length < 2
      ? []
      : await db.travelRequest.findMany({
          where: {
            status: "PENDING",
            employee: { ...employeeTenantWhere(ctx.companyId), ...nameWhere(q) },
          },
          take: 5,
          include: { employee: { select: { firstName: true, lastName: true, empCode: true } } },
        });
  if (!id && q.length < 2) {
    return { ok: false, text: "Whose travel? Example: Approve Ali travel." };
  }
  if (rows.length === 0) return { ok: true, text: "No pending travel matched." };
  if (rows.length > 1) {
    return {
      ok: true,
      text: `More than one trip: ${rows.map((r) => `${label(r.employee)} ${r.destination ?? r.purpose ?? r.id}`).join("; ")}.`,
    };
  }
  const r = rows[0];
  const dest = r.destination || r.purpose || "trip";
  const preview = `${decision === "APPROVED" ? "Approve" : "Reject"} ${label(r.employee)} travel (${dest}).`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: { tool: "decide_travel", args: { id: r.id, decision }, preview },
  };
}

export async function executeDecideTravel(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, APPROVER_ROLES)) {
    return { ok: false, text: "You cannot review travel." };
  }
  const id = String(args.id ?? "");
  const decision = decisionOf(args, "APPROVED");
  const existing = await db.travelRequest.findFirst({
    where: { id, status: "PENDING", ...viaEmployee(ctx.companyId) },
  });
  if (!existing) return { ok: false, text: "That travel request is no longer pending." };
  await db.travelRequest.update({
    where: { id },
    data: {
      status: decision,
      approvedById: ctx.userId,
      approvedAt: new Date(),
    },
  });
  const { revalidateModule } = await import("@/lib/revalidate");
  revalidateModule("travel");
  return { ok: true, text: `Travel is ${decision.toLowerCase()}.` };
}
