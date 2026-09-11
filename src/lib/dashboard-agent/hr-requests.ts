import { db } from "@/lib/db";
import { employeeTenantWhere, viaEmployee } from "@/lib/tenant";
import { getLeaveBalancesForTypes } from "@/lib/hr-rules";
import {
  applyProfileChangeApproval,
  canReviewProfileRequest,
  parseProposedJson,
  PROFILE_FIELD_LABELS,
} from "@/lib/profile-change-request";
import { hasAnyRole, HR_ROLES, PAYROLL_ROLES } from "@/lib/rbac";
import type { AgentContext, ToolOutcome } from "./types";
import { parsePersonQuery, parseReviewNote } from "./parse";
import { label, nameWhere } from "./hr-approvals";

const PAYSLIP_REASON: Record<string, string> = {
  BANK_LOAN: "bank loan",
  VISA_EMBASSY: "visa / embassy",
  TAX: "tax",
  EMPLOYER_VERIFY: "employer verify",
  OTHER: "other",
};

function personQ(args: Record<string, unknown>) {
  return String(args.name ?? parsePersonQuery(String(args.q ?? ""))).trim();
}

function profileChanged(proposedJson: string, currentJson: string) {
  const p = parseProposedJson(proposedJson);
  const c = parseProposedJson(currentJson);
  const bits: string[] = [];
  for (const k of ["phone", "address", "city", "country", "gender", "dateOfBirth"] as const) {
    if (p[k] != null && String(p[k]) !== "" && String(p[k]) !== String(c[k] ?? "")) {
      bits.push(PROFILE_FIELD_LABELS[k] ?? k);
    }
  }
  if (p.emergency && JSON.stringify(p.emergency) !== JSON.stringify(c.emergency ?? {})) {
    bits.push("emergency contact");
  }
  return bits.slice(0, 5).join(", ") || "profile details";
}

export async function pendingTickets(ctx: AgentContext): Promise<ToolOutcome> {
  if (ctx.graphKind !== "hr" && ctx.graphKind !== "admin") {
    return { ok: false, text: "Ticket queues are for HR." };
  }
  const rows = await db.ticket.findMany({
    where: {
      status: { in: ["OPEN", "IN_PROGRESS"] },
      ...viaEmployee(ctx.companyId),
    },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: {
      title: true,
      status: true,
      priority: true,
      employee: { select: { firstName: true, lastName: true, empCode: true } },
    },
  });
  if (rows.length === 0) {
    return { ok: true, text: "No open tickets." };
  }
  const lines = rows.map(
    (r) =>
      `${label(r.employee)} · ${r.status} · ${r.priority}: ${r.title.slice(0, 60)}`
  );
  return {
    ok: true,
    text: `${rows.length} open ticket${rows.length === 1 ? "" : "s"}. Say Close <name> ticket or Resolve <name> ticket.\n${lines.join("\n")}`,
  };
}

export async function previewDecideTicket(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, HR_ROLES)) {
    return { ok: false, text: "You cannot update tickets." };
  }
  const status = String(args.status ?? "RESOLVED").toUpperCase();
  if (!["RESOLVED", "CLOSED", "IN_PROGRESS"].includes(status)) {
    return { ok: false, text: "Ticket status must be resolve, close, or in progress." };
  }
  const id = String(args.id ?? "");
  const q = personQ(args);
  const statuses =
    status === "CLOSED" ? ["OPEN", "IN_PROGRESS", "RESOLVED"] : ["OPEN", "IN_PROGRESS"];
  const rows = id
    ? await db.ticket.findMany({
        where: { id, ...viaEmployee(ctx.companyId) },
        take: 1,
        select: {
          id: true,
          title: true,
          status: true,
          employee: { select: { firstName: true, lastName: true, empCode: true } },
        },
      })
    : q.length < 2
      ? []
      : await db.ticket.findMany({
          where: {
            status: { in: statuses },
            employee: { ...employeeTenantWhere(ctx.companyId), ...nameWhere(q) },
          },
          take: 5,
          select: {
            id: true,
            title: true,
            status: true,
            employee: { select: { firstName: true, lastName: true, empCode: true } },
          },
        });
  if (!id && q.length < 2) {
    return { ok: false, text: "Whose ticket? Example: Close Ali ticket. Resolve Sara ticket." };
  }
  if (rows.length === 0) return { ok: true, text: "No open ticket matched that name." };
  if (rows.length > 1) {
    return {
      ok: true,
      text: `More than one ticket. Be specific: ${rows
        .map((r) => `${label(r.employee)} ${r.status} “${r.title.slice(0, 40)}”`)
        .join("; ")}.`,
    };
  }
  const r = rows[0];
  const note = parseReviewNote(String(args.q ?? args.note ?? ""));
  const preview = `${status === "CLOSED" ? "Close" : status === "IN_PROGRESS" ? "Set in progress" : "Resolve"} ${label(r.employee)} ticket “${r.title}” (now ${r.status}).`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "decide_ticket",
      args: { id: r.id, status, note },
      preview,
    },
  };
}

export async function executeDecideTicket(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, HR_ROLES)) {
    return { ok: false, text: "You cannot update tickets." };
  }
  const id = String(args.id ?? "");
  const status = String(args.status ?? "RESOLVED").toUpperCase();
  const note = String(args.note ?? "").trim().slice(0, 1000);
  const existing = await db.ticket.findFirst({
    where: { id, ...viaEmployee(ctx.companyId) },
    select: {
      id: true,
      title: true,
      status: true,
      employee: { select: { firstName: true } },
    },
  });
  if (!existing) return { ok: false, text: "That ticket was not found." };
  if (existing.status === status) {
    return { ok: true, text: `That ticket is already ${status.toLowerCase()}.` };
  }
  await db.ticket.update({
    where: { id },
    data: {
      status,
      resolution: note || undefined,
      resolvedAt: status === "RESOLVED" ? new Date() : undefined,
    },
  });
  const { revalidateModule } = await import("@/lib/revalidate");
  revalidateModule("tickets", [`/dashboard/helpdesk/${id}`]);
  return {
    ok: true,
    text: `${existing.employee.firstName}'s ticket is ${status.toLowerCase()}.`,
  };
}

export async function previewDecidePayslip(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, PAYROLL_ROLES)) {
    return { ok: false, text: "You cannot review payslip requests." };
  }
  const decision = String(args.decision ?? "APPROVED").toUpperCase() === "REJECTED"
    ? "REJECTED"
    : "APPROVED";
  const note = parseReviewNote(String(args.q ?? args.note ?? ""));
  if (decision === "REJECTED" && note.length < 3) {
    return {
      ok: false,
      text: "Rejection needs a reason. Example: Reject Sara payslip because the request is not for a visa.",
    };
  }
  const id = String(args.id ?? "");
  const q = personQ(args);
  const rows = id
    ? await db.payslipRequest.findMany({
        where: { id, status: "PENDING", companyId: ctx.companyId },
        take: 1,
        include: { employee: { select: { firstName: true, lastName: true, empCode: true } } },
      })
    : q.length < 2
      ? []
      : await db.payslipRequest.findMany({
          where: {
            status: "PENDING",
            companyId: ctx.companyId,
            employee: { ...employeeTenantWhere(ctx.companyId), ...nameWhere(q) },
          },
          take: 5,
          include: { employee: { select: { firstName: true, lastName: true, empCode: true } } },
        });
  if (!id && q.length < 2) {
    return { ok: false, text: "Whose payslip request? Example: Approve Sara payslip request." };
  }
  if (rows.length === 0) return { ok: true, text: "No pending payslip request matched that name." };
  if (rows.length > 1) {
    return {
      ok: true,
      text: `More than one payslip request: ${rows
        .map(
          (r) =>
            `${label(r.employee)} ${r.monthCount} month(s), ${PAYSLIP_REASON[r.reasonType] ?? r.reasonType}`
        )
        .join("; ")}.`,
    };
  }
  const r = rows[0];
  const why = PAYSLIP_REASON[r.reasonType] ?? r.reasonType;
  const preview = `${decision === "APPROVED" ? "Approve" : "Reject"} ${label(r.employee)} payslip request (${r.monthCount} month${r.monthCount === 1 ? "" : "s"}, ${why}).`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "decide_payslip",
      args: { id: r.id, decision, note },
      preview,
    },
  };
}

export async function executeDecidePayslip(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, PAYROLL_ROLES)) {
    return { ok: false, text: "You cannot review payslip requests." };
  }
  const id = String(args.id ?? "");
  const decision = String(args.decision ?? "APPROVED").toUpperCase() === "REJECTED"
    ? "REJECTED"
    : "APPROVED";
  const note = String(args.note ?? "").trim().slice(0, 1000);
  if (decision === "REJECTED" && note.length < 3) {
    return { ok: false, text: "Rejection needs a reason." };
  }
  const existing = await db.payslipRequest.findFirst({
    where: { id, status: "PENDING", companyId: ctx.companyId },
    include: { employee: { select: { firstName: true } } },
  });
  if (!existing) return { ok: false, text: "That payslip request is no longer pending." };
  await db.payslipRequest.update({
    where: { id },
    data: {
      status: decision,
      reviewNote: note || null,
      reviewerUserId: ctx.userId,
      reviewedAt: new Date(),
    },
  });
  const { revalidateModule } = await import("@/lib/revalidate");
  revalidateModule("payroll", [
    "/dashboard",
    "/dashboard/my-payslips",
    "/dashboard/payroll/payslip-requests",
  ]);
  return {
    ok: true,
    text: `${existing.employee.firstName}'s payslip request is ${decision.toLowerCase()}.`,
  };
}

export async function previewDecideProfile(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, HR_ROLES)) {
    return { ok: false, text: "You cannot review profile changes." };
  }
  const decision = String(args.decision ?? "APPROVED").toUpperCase() === "REJECTED"
    ? "REJECTED"
    : "APPROVED";
  const note = parseReviewNote(String(args.q ?? args.note ?? ""));
  if (decision === "REJECTED" && note.length < 3) {
    return {
      ok: false,
      text: "Rejection needs a reason. Example: Reject Ali profile because the phone number is wrong.",
    };
  }
  const id = String(args.id ?? "");
  const q = personQ(args);
  const rows = id
    ? await db.profileChangeRequest.findMany({
        where: { id, status: "PENDING", companyId: ctx.companyId },
        take: 1,
        include: {
          employee: {
            select: {
              firstName: true,
              lastName: true,
              empCode: true,
              userId: true,
              user: { select: { role: true } },
            },
          },
        },
      })
    : q.length < 2
      ? []
      : await db.profileChangeRequest.findMany({
          where: {
            status: "PENDING",
            companyId: ctx.companyId,
            employee: { ...employeeTenantWhere(ctx.companyId), ...nameWhere(q) },
          },
          take: 5,
          include: {
            employee: {
              select: {
                firstName: true,
                lastName: true,
                empCode: true,
                userId: true,
                user: { select: { role: true } },
              },
            },
          },
        });
  if (!id && q.length < 2) {
    return { ok: false, text: "Whose profile request? Example: Approve Ali profile request." };
  }
  if (rows.length === 0) return { ok: true, text: "No pending profile change matched that name." };
  if (rows.length > 1) {
    return {
      ok: true,
      text: `More than one profile request: ${rows.map((r) => label(r.employee)).join("; ")}.`,
    };
  }
  const r = rows[0];
  if (!canReviewProfileRequest(ctx.role, r.employee.user?.role ?? "EMPLOYEE")) {
    return { ok: false, text: "Only Super Admin can review this HR profile request." };
  }
  if (r.employee.userId === ctx.userId) {
    return { ok: false, text: "You cannot review your own profile request." };
  }
  const fields = profileChanged(r.proposedJson, r.currentJson);
  const preview = `${decision === "APPROVED" ? "Approve" : "Reject"} ${label(r.employee)} profile change (${fields}).`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "decide_profile",
      args: { id: r.id, decision, note },
      preview,
    },
  };
}

export async function executeDecideProfile(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, HR_ROLES)) {
    return { ok: false, text: "You cannot review profile changes." };
  }
  const id = String(args.id ?? "");
  const decision = String(args.decision ?? "APPROVED").toUpperCase() === "REJECTED"
    ? "REJECTED"
    : "APPROVED";
  const note = String(args.note ?? "").trim().slice(0, 1000);
  if (decision === "REJECTED" && note.length < 3) {
    return { ok: false, text: "Rejection needs a reason." };
  }
  const existing = await db.profileChangeRequest.findFirst({
    where: { id, status: "PENDING", companyId: ctx.companyId },
    include: {
      employee: {
        select: {
          firstName: true,
          userId: true,
          user: { select: { role: true } },
        },
      },
    },
  });
  if (!existing) return { ok: false, text: "That profile request is no longer pending." };
  if (!canReviewProfileRequest(ctx.role, existing.employee.user?.role ?? "EMPLOYEE")) {
    return { ok: false, text: "Only Super Admin can review this HR profile request." };
  }
  if (existing.employee.userId === ctx.userId) {
    return { ok: false, text: "You cannot review your own profile request." };
  }
  if (decision === "APPROVED") {
    await applyProfileChangeApproval({
      employeeId: existing.employeeId,
      proposedJson: existing.proposedJson,
    });
  }
  await db.profileChangeRequest.update({
    where: { id },
    data: {
      status: decision,
      reviewNote: note || null,
      reviewerUserId: ctx.userId,
      reviewedAt: new Date(),
    },
  });
  const { revalidateModule } = await import("@/lib/revalidate");
  revalidateModule("settings", [
    "/dashboard",
    "/dashboard/settings",
    "/dashboard/settings/profile-requests",
  ]);
  revalidateModule("employees", ["/dashboard/employees"]);
  return {
    ok: true,
    text: `${existing.employee.firstName}'s profile request is ${decision.toLowerCase()}.`,
  };
}

export async function leaveBalanceOf(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (ctx.graphKind !== "hr" && ctx.graphKind !== "admin") {
    return { ok: false, text: "Ask “my leave balance” for your own days." };
  }
  let emp: { id: string; firstName: string; lastName: string; empCode: string } | null =
    null;
  if (args.self) {
    emp = await db.employee.findFirst({
      where: { userId: ctx.userId, ...employeeTenantWhere(ctx.companyId) },
      select: { id: true, firstName: true, lastName: true, empCode: true },
    });
    if (!emp) {
      return { ok: false, text: "No employee profile is linked to your account." };
    }
  } else {
    const q = personQ(args);
    if (q.length < 2) {
      return { ok: false, text: "Whose leave? Example: Ali remaining leave." };
    }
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
        text: `More than one person. Use a full name or code: ${people.map((p) => label(p)).join("; ")}.`,
      };
    }
    emp = people[0];
  }
  if (!emp) return { ok: false, text: "Employee not found." };
  const types = await db.leaveType.findMany({
    where: { companyId: ctx.companyId, allowedDays: { gt: 0 } },
    select: { id: true, name: true, allowedDays: true, isPaid: true },
    orderBy: { name: "asc" },
    take: 8,
  });
  if (types.length === 0) {
    return { ok: true, text: "No leave types are configured yet." };
  }
  const year = new Date().getFullYear();
  const map = await getLeaveBalancesForTypes({
    employeeId: emp.id,
    leaveTypes: types,
    year,
  });
  const lines = types.map((t) => {
    const bal = map.get(t.id);
    return `${t.name} ${bal?.remaining ?? 0} left`;
  });
  return {
    ok: true,
    text: `${label(emp)} ${year}: ${lines.join(", ")}.`,
  };
}
