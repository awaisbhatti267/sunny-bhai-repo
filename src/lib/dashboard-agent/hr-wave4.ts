import { db } from "@/lib/db";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";
import {
  employeeTenantWhere,
  companyTenantWhere,
  viaEmployee,
  getCompanyForTenant,
} from "@/lib/tenant";
import { persistHrLetter, buildHrLetterDraft, parseLetterType } from "@/lib/hr-letter-actions";
import { persistCompanyAlert } from "@/lib/alert-actions";
import { DEFAULT_ONBOARDING_STEPS } from "@/lib/onboarding";
import { parseLocalDateKey } from "@/lib/dates";
import type { AgentContext, ToolOutcome } from "./types";
import {
  companyTodayKey,
  normalizeChat,
  parseDateRange,
  parsePersonQuery,
} from "./parse";
import { label, nameWhere } from "./hr-approvals";

function canHr(ctx: AgentContext) {
  return hasAnyRole(ctx.role, HR_ROLES);
}

type Step = { id: string; label: string; done: boolean };

function parseAlertDraft(message: string): { title: string; message: string; type: string } {
  const colon =
    message.match(/alert[:\-–—]\s*(.+)$/i) ||
    message.match(/announce(?:ment)?[:\-–—]\s*(.+)$/i);
  const body = (colon?.[1] ?? message)
    .replace(
      /\b(send|issue|create|please|an|a|the|alert|announcement|announce|company)\b/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
  const title = (body || "Company alert").slice(0, 80);
  const msg = (body || "Company alert").slice(0, 500);
  const m = normalizeChat(message);
  const type = /\b(eid|holiday|event|celebration|party)\b/.test(m) ? "EVENT" : "CUSTOM";
  return { title, message: msg, type };
}

function parseJobQuery(message: string): string {
  const m = normalizeChat(message);
  const hit =
    m.match(/\b(?:for|on)\s+(?:the\s+)?(.+?)\s+job\b/) ||
    m.match(/\b(.+?)\s+job\s+(?:applicants?|applications?)\b/) ||
    m.match(/\b(?:the\s+)?(.+?)\s+(?:role|opening)\b/);
  if (!hit) return "";
  return hit[1]
    .replace(/\b(the|a|an|open|how many|applicants?|applications?)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export async function previewIssueLetter(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can issue letters." };
  const message = String(args.q ?? "");
  const type = String(args.type ?? parseLetterType(message) ?? "").trim();
  if (!type) {
    return {
      ok: false,
      text: "Which letter? Example: Issue Ali an experience letter. Also: salary certificate, NOC, offer letter.",
    };
  }
  const name = String(args.name ?? parsePersonQuery(message)).trim();
  if (name.length < 2) {
    return {
      ok: false,
      text: `Who should receive the ${type.replace(/_/g, " ").toLowerCase()}? Example: Issue Ali an experience letter.`,
    };
  }
  const people = await db.employee.findMany({
    where: {
      ...employeeTenantWhere(ctx.companyId),
      status: { notIn: ["TERMINATED"] },
      ...nameWhere(name),
    },
    select: { id: true, firstName: true, lastName: true, empCode: true },
    take: 5,
  });
  if (people.length === 0) {
    return { ok: true, text: `No employee matched “${name}”.` };
  }
  if (people.length > 1) {
    return {
      ok: true,
      text: `More than one person. Use a full name or code: ${people.map((p) => label(p)).join("; ")}.`,
    };
  }
  const emp = people[0];
  const draft = await buildHrLetterDraft({
    companyId: ctx.companyId,
    employeeId: emp.id,
    type,
  });
  if (!draft.ok) return { ok: false, text: draft.message };
  const source = draft.usedCompanyTemplate
    ? "Uses your company template."
    : "Uses the standard template; extra dates/amounts stay as placeholders unless you fill them on HR Letters.";
  const preview = `Issue ${draft.typeLabel} to ${draft.employeeLabel}. ${source} Preview: ${draft.snippet}`;
  return {
    ok: true,
    text: preview + " Confirm to save on HR Letters.",
    confirm: {
      tool: "issue_letter",
      args: {
        employeeId: emp.id,
        type,
        subject: draft.subject,
        content: draft.content,
      },
      preview,
    },
  };
}

export async function executeIssueLetter(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can issue letters." };
  const employeeId = String(args.employeeId ?? "");
  const type = String(args.type ?? "");
  const subject = String(args.subject ?? "").trim();
  const content = String(args.content ?? "").trim();
  if (!employeeId || !type || !subject || !content) {
    return { ok: false, text: "Letter details are incomplete. Ask again, then confirm." };
  }
  const saved = await persistHrLetter({
    companyId: ctx.companyId,
    userId: ctx.userId,
    employeeId,
    type,
    subject,
    content,
  });
  if (!saved.ok) return { ok: false, text: saved.message };
  return {
    ok: true,
    text: `Saved ${saved.letter.type.replace(/_/g, " ")} on HR Letters. Open /dashboard/hr-letters/${saved.letter.id} for the full document.`,
  };
}

export async function previewSendAlert(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can send company alerts." };
  const message = String(args.q ?? "");
  const draft = parseAlertDraft(message);
  const title = String(args.title ?? draft.title).trim();
  const body = String(args.message ?? draft.message).trim();
  const type = String(args.type ?? draft.type).trim() || "CUSTOM";
  if (title.length < 3) {
    return {
      ok: false,
      text: "What should the alert say? Example: Send Eid holiday alert. Or: Send alert: office closed tomorrow.",
    };
  }
  const tz = (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  const dates = parseDateRange(message, today);
  const when = dates.from && dates.from !== today
    ? new Date(`${dates.from}T09:00:00`)
    : new Date();
  const whenLabel = when.getTime() <= Date.now() + 60_000
    ? "now (emails if mail is configured)"
    : `scheduled ${dates.from} 09:00`;
  const preview = `Send ${type} alert to ALL: “${title}”. ${whenLabel}. Same as Alerts page.`;
  return {
    ok: true,
    text: preview + " Confirm to create.",
    confirm: {
      tool: "send_alert",
      args: {
        type,
        title,
        message: body,
        targetRole: "ALL",
        scheduledAt: when.toISOString(),
      },
      preview,
    },
  };
}

export async function executeSendAlert(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can send company alerts." };
  const title = String(args.title ?? "").trim();
  const message = String(args.message ?? "").trim();
  const type = String(args.type ?? "CUSTOM").trim();
  const scheduledAt = args.scheduledAt
    ? new Date(String(args.scheduledAt))
    : new Date();
  if (title.length < 3 || message.length < 1) {
    return { ok: false, text: "Alert title and message are required." };
  }
  const saved = await persistCompanyAlert({
    companyId: ctx.companyId,
    type,
    title,
    message,
    targetRole: String(args.targetRole ?? "ALL"),
    scheduledAt: Number.isNaN(scheduledAt.getTime()) ? new Date() : scheduledAt,
  });
  if (!saved.ok) return { ok: false, text: saved.message };
  const mailBit = saved.emailed
    ? " Email sent to staff."
    : saved.mailConfigured
      ? saved.mailError
        ? ` Saved, but email failed: ${saved.mailError}.`
        : " Saved. Email will send when due."
      : " Saved on Alerts. Mail is not configured, so no email went out.";
  return {
    ok: true,
    text: `Alert “${saved.alert.title}” is on Alerts.${mailBit}`,
  };
}

export async function reportsSnapshot(ctx: AgentContext): Promise<ToolOutcome> {
  if (ctx.graphKind !== "hr" && ctx.graphKind !== "admin") {
    return { ok: false, text: "Reports are for HR." };
  }
  const emp = employeeTenantWhere(ctx.companyId);
  const via = viaEmployee(ctx.companyId);
  const tz = (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  const day = parseLocalDateKey(today);
  const [active, pendingLeave, todayAtt, processedPay, openJobs] = await Promise.all([
    db.employee.count({ where: { status: "ACTIVE", ...emp } }),
    db.leaveRequest.count({ where: { status: "PENDING", ...via } }),
    db.attendance.count({ where: { date: day, ...via } }),
    db.payrollRecord.count({
      where: { companyId: ctx.companyId, status: "PROCESSED" },
    }),
    db.jobPosting.count({
      where: { status: "OPEN", ...companyTenantWhere(ctx.companyId) },
    }),
  ]);
  return {
    ok: true,
    text: `${today} snapshot: ${active} active employees, ${todayAtt} attendance rows, ${pendingLeave} pending leave, ${processedPay} processed unpaid payroll rows, ${openJobs} open jobs. Charts and CSV: /dashboard/reports.`,
  };
}

export async function onboardingStatus(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Onboarding is for HR." };
  const message = String(args.q ?? "");
  const name = String(args.name ?? parsePersonQuery(message)).trim();

  if (name.length >= 2) {
    const people = await db.employee.findMany({
      where: {
        ...employeeTenantWhere(ctx.companyId),
        status: { notIn: ["TERMINATED"] },
        ...nameWhere(name),
      },
      select: { id: true, firstName: true, lastName: true, empCode: true },
      take: 5,
    });
    if (people.length === 0) {
      return { ok: true, text: `No employee matched “${name}”.` };
    }
    if (people.length > 1) {
      return {
        ok: true,
        text: `More than one person. Use a full name or code: ${people.map((p) => label(p)).join("; ")}.`,
      };
    }
    const emp = people[0];
    let checklist = await db.onboardingChecklist.findUnique({
      where: { employeeId: emp.id },
    });
    if (!checklist) {
      checklist = await db.onboardingChecklist.create({
        data: {
          employeeId: emp.id,
          stepsJson: JSON.stringify(DEFAULT_ONBOARDING_STEPS),
          progressPercent: 0,
        },
      });
    }
    let steps: Step[] = DEFAULT_ONBOARDING_STEPS;
    try {
      steps = JSON.parse(checklist.stepsJson) as Step[];
    } catch {
      /* keep defaults */
    }
    const pending = steps.filter((s) => !s.done).map((s) => s.label);
    const done = steps.filter((s) => s.done).length;
    if (pending.length === 0) {
      return {
        ok: true,
        text: `${label(emp)} onboarding is complete (${checklist.progressPercent}%).`,
      };
    }
    return {
      ok: true,
      text: `${label(emp)} onboarding ${checklist.progressPercent}% (${done}/${steps.length}). Still open: ${pending.join(", ")}.`,
    };
  }

  const rows = await db.onboardingChecklist.findMany({
    where: {
      progressPercent: { lt: 100 },
      employee: employeeTenantWhere(ctx.companyId),
    },
    orderBy: { progressPercent: "asc" },
    take: 6,
    select: {
      progressPercent: true,
      employee: { select: { firstName: true, lastName: true, empCode: true } },
    },
  });
  if (rows.length === 0) {
    return {
      ok: true,
      text: "No incomplete onboarding checklists. Ask “Sara onboarding” for one person.",
    };
  }
  const lines = rows.map((r) => `${label(r.employee)} ${r.progressPercent}%`);
  return {
    ok: true,
    text: `${rows.length} incomplete onboarding.\n${lines.join("\n")}`,
  };
}

export async function recruitmentStatus(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (ctx.graphKind !== "hr" && ctx.graphKind !== "admin") {
    return { ok: false, text: "Recruitment is for HR." };
  }
  const message = String(args.q ?? "");
  const titleQ = String(args.job ?? parseJobQuery(message)).trim();
  const jobs = await db.jobPosting.findMany({
    where: {
      status: "OPEN",
      ...companyTenantWhere(ctx.companyId),
      ...(titleQ.length >= 2
        ? { title: { contains: titleQ, mode: "insensitive" as const } }
        : {}),
    },
    orderBy: { postedAt: "desc" },
    take: 8,
    select: {
      title: true,
      positions: true,
      location: true,
      department: { select: { name: true } },
      _count: { select: { applications: true } },
    },
  });
  if (jobs.length === 0) {
    return {
      ok: true,
      text: titleQ
        ? `No open job matched “${titleQ}”.`
        : "No open jobs. Post one on Recruitment.",
    };
  }
  const lines = jobs.map((j) => {
    const dept = j.department?.name ? ` · ${j.department.name}` : "";
    return `${j.title}${dept}: ${j._count.applications} applicant${j._count.applications === 1 ? "" : "s"} (${j.positions} seat${j.positions === 1 ? "" : "s"})`;
  });
  const extra = jobs.length === 8 ? " (showing 8)" : "";
  return {
    ok: true,
    text: `${jobs.length} open job${jobs.length === 1 ? "" : "s"}${extra}.\n${lines.join("\n")}`,
  };
}
