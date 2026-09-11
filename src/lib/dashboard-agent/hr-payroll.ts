import { db } from "@/lib/db";
import { employeeTenantWhere, getCompanyForTenant } from "@/lib/tenant";
import { hasAnyRole, PAYROLL_ROLES } from "@/lib/rbac";
import { formatCurrency } from "@/lib/utils";
import {
  markProcessedPayrollPaid,
  runCompanyPayroll,
} from "@/lib/payroll-actions";
import type { AgentContext, ToolOutcome } from "./types";
import {
  companyTodayKey,
  parsePayrollPeriod,
  parsePersonQuery,
} from "./parse";
import { label, nameWhere } from "./hr-approvals";

function canPay(ctx: AgentContext) {
  return hasAnyRole(ctx.role, PAYROLL_ROLES);
}

async function periodOf(ctx: AgentContext, args: Record<string, unknown>) {
  const tz = (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  if (args.month && args.year) {
    const month = Number(args.month);
    const year = Number(args.year);
    return parsePayrollPeriod("", today, { month, year });
  }
  return parsePayrollPeriod(String(args.q ?? ""), today);
}

export async function payrollStatus(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canPay(ctx)) return { ok: false, text: "Payroll status is for HR / Finance." };
  const period = await periodOf(ctx, args);
  const [draft, processed, paid, sums, active] = await Promise.all([
    db.payrollRecord.count({
      where: {
        companyId: ctx.companyId,
        month: period.month,
        year: period.year,
        status: "DRAFT",
      },
    }),
    db.payrollRecord.count({
      where: {
        companyId: ctx.companyId,
        month: period.month,
        year: period.year,
        status: "PROCESSED",
      },
    }),
    db.payrollRecord.count({
      where: {
        companyId: ctx.companyId,
        month: period.month,
        year: period.year,
        status: "PAID",
      },
    }),
    db.payrollRecord.aggregate({
      where: {
        companyId: ctx.companyId,
        month: period.month,
        year: period.year,
        status: { in: ["PROCESSED", "PAID"] },
      },
      _sum: { netPay: true },
    }),
    db.employee.count({
      where: { status: "ACTIVE", ...employeeTenantWhere(ctx.companyId) },
    }),
  ]);
  const net = formatCurrency(sums._sum.netPay ?? 0);
  if (draft + processed + paid === 0) {
    return {
      ok: true,
      text: `${period.label}: no payroll rows yet (${active} active employees). Say: Run payroll for ${period.label}.`,
    };
  }
  return {
    ok: true,
    text: `${period.label}: ${processed} processed, ${paid} paid, ${draft} draft. Net ${net}. ${active} active employees.`,
  };
}

export async function overtimePending(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canPay(ctx)) return { ok: false, text: "Overtime is for HR / Finance." };
  const period = await periodOf(ctx, args);
  const from = new Date(period.year, period.month - 1, 1);
  const to = new Date(period.year, period.month, 0, 23, 59, 59);
  const [pendingN, approvedN, rows] = await Promise.all([
    db.overtimeRecord.count({
      where: {
        companyId: ctx.companyId,
        status: "PENDING",
        date: { gte: from, lte: to },
      },
    }),
    db.overtimeRecord.count({
      where: {
        companyId: ctx.companyId,
        status: "APPROVED",
        date: { gte: from, lte: to },
      },
    }),
    db.overtimeRecord.findMany({
      where: {
        companyId: ctx.companyId,
        status: "PENDING",
        date: { gte: from, lte: to },
      },
      orderBy: { date: "desc" },
      take: 6,
      select: {
        otMinutes: true,
        otAmount: true,
        date: true,
        employee: { select: { firstName: true, lastName: true, empCode: true } },
      },
    }),
  ]);
  if (pendingN === 0 && approvedN === 0) {
    return { ok: true, text: `${period.label}: no overtime records.` };
  }
  const lines = rows.map((r) => {
    const d = `${r.date.getFullYear()}-${String(r.date.getMonth() + 1).padStart(2, "0")}-${String(r.date.getDate()).padStart(2, "0")}`;
    return `${label(r.employee)} ${d} ${Math.round(r.otMinutes / 60)}h ${formatCurrency(r.otAmount)}`;
  });
  const extra = pendingN > rows.length ? ` +${pendingN - rows.length} more` : "";
  return {
    ok: true,
    text: `${period.label}: ${pendingN} pending OT, ${approvedN} approved.${lines.length ? `\n${lines.join("\n")}${extra}` : ""}`,
  };
}

export async function employeePay(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canPay(ctx)) return { ok: false, text: "Employee payroll is for HR / Finance." };
  const q = String(args.name ?? parsePersonQuery(String(args.q ?? ""))).trim();
  if (q.length < 2) {
    return { ok: false, text: "Whose pay? Example: Ali September salary." };
  }
  const period = await periodOf(ctx, args);
  const people = await db.employee.findMany({
    where: {
      ...employeeTenantWhere(ctx.companyId),
      status: { notIn: ["TERMINATED"] },
      ...nameWhere(q),
    },
    select: { id: true, firstName: true, lastName: true, empCode: true },
    take: 5,
  });
  if (people.length === 0) return { ok: true, text: `No employee matched “${q}”.` };
  if (people.length > 1) {
    return {
      ok: true,
      text: `More than one person: ${people.map((p) => label(p)).join("; ")}.`,
    };
  }
  const emp = people[0];
  const row = await db.payrollRecord.findFirst({
    where: {
      employeeId: emp.id,
      month: period.month,
      year: period.year,
      companyId: ctx.companyId,
    },
    select: { status: true, netPay: true, overtime: true },
  });
  if (!row) {
    return {
      ok: true,
      text: `${label(emp)} has no ${period.label} payroll row yet. Say: Run payroll for ${period.label}.`,
    };
  }
  return {
    ok: true,
    text: `${label(emp)} ${period.label}: ${row.status}, net ${formatCurrency(row.netPay)}, OT ${formatCurrency(row.overtime)}.`,
  };
}

export async function previewRunPayroll(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canPay(ctx)) return { ok: false, text: "You cannot run payroll." };
  const period = await periodOf(ctx, args);
  const [active, paid] = await Promise.all([
    db.employee.count({
      where: { status: "ACTIVE", ...employeeTenantWhere(ctx.companyId) },
    }),
    db.payrollRecord.count({
      where: {
        companyId: ctx.companyId,
        month: period.month,
        year: period.year,
        status: "PAID",
      },
    }),
  ]);
  if (active === 0) return { ok: false, text: "No active employees to run payroll for." };
  const preview = `Run payroll for ${period.label}: ${active} active employees${paid ? `, skip ${paid} already PAID` : ""}. Writes PROCESSED rows on Payroll.`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "run_payroll",
      args: { month: period.month, year: period.year },
      preview,
    },
  };
}

export async function executeRunPayroll(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canPay(ctx)) return { ok: false, text: "You cannot run payroll." };
  const month = Number(args.month);
  const year = Number(args.year);
  if (!month || !year) return { ok: false, text: "Month and year are required." };
  const result = await runCompanyPayroll({
    companyId: ctx.companyId,
    month,
    year,
  });
  return {
    ok: true,
    text: `Payroll saved for ${month}/${year}: ${result.processed} processed, ${result.drafted} draft, ${result.skippedPaid} already paid. Open Payroll to review.`,
  };
}

export async function previewMarkPaid(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canPay(ctx)) return { ok: false, text: "You cannot mark salary paid." };
  const period = await periodOf(ctx, args);
  const q = String(args.name ?? parsePersonQuery(String(args.q ?? ""))).trim();
  let employeeId: string | undefined;
  let who = `all PROCESSED rows`;
  if (q.length >= 2) {
    const people = await db.employee.findMany({
      where: {
        ...employeeTenantWhere(ctx.companyId),
        ...nameWhere(q),
      },
      select: { id: true, firstName: true, lastName: true, empCode: true },
      take: 5,
    });
    if (people.length === 0) return { ok: true, text: `No employee matched “${q}”.` };
    if (people.length > 1) {
      return {
        ok: true,
        text: `More than one person: ${people.map((p) => label(p)).join("; ")}.`,
      };
    }
    employeeId = people[0].id;
    who = label(people[0]);
  }
  const n = await db.payrollRecord.count({
    where: {
      companyId: ctx.companyId,
      month: period.month,
      year: period.year,
      status: "PROCESSED",
      ...(employeeId ? { employeeId } : {}),
    },
  });
  if (n === 0) {
    return {
      ok: true,
      text: `No PROCESSED payroll to mark paid for ${who} in ${period.label}. Run payroll first.`,
    };
  }
  const preview = `Mark ${n} PROCESSED ${period.label} row${n === 1 ? "" : "s"} PAID (${who}). Employees get a salary-paid notification.`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "mark_paid",
      args: {
        month: period.month,
        year: period.year,
        ...(employeeId ? { employeeId } : {}),
      },
      preview,
    },
  };
}

export async function executeMarkPaid(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canPay(ctx)) return { ok: false, text: "You cannot mark salary paid." };
  const month = Number(args.month);
  const year = Number(args.year);
  const employeeId = args.employeeId ? String(args.employeeId) : undefined;
  const result = await markProcessedPayrollPaid({
    companyId: ctx.companyId,
    month,
    year,
    employeeId,
  });
  if (!result.ok) return { ok: false, text: result.message };
  return {
    ok: true,
    text: `${result.updated} salary row${result.updated === 1 ? "" : "s"} marked PAID. Employees were notified. Open Payroll to verify.`,
  };
}
