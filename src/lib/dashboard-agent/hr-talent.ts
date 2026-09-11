import { db } from "@/lib/db";
import {
  employeeTenantWhere,
  companyTenantWhere,
  getCompanyForTenant,
} from "@/lib/tenant";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";
import { formatCurrency } from "@/lib/utils";
import {
  createExitRecord,
  createPerformanceReview,
  patchApplicationStatus,
  scheduleInterview,
  suggestSeparationSettlement,
} from "@/lib/talent-actions";
import type { AgentContext, ToolOutcome } from "./types";
import {
  addDaysKey,
  companyTodayKey,
  parseApplicantStage,
  parseDateRange,
  parsePersonQuery,
  parseReviewPeriod,
  parseReviewNote,
  parseSeparationType,
} from "./parse";
import { label, nameWhere } from "./hr-approvals";

function canHr(ctx: AgentContext) {
  return hasAnyRole(ctx.role, HR_ROLES);
}

async function myEmployeeId(ctx: AgentContext) {
  const me = await db.employee.findFirst({
    where: { userId: ctx.userId, user: { companyId: ctx.companyId } },
    select: { id: true },
  });
  return me?.id ?? null;
}

export async function manpowerStatus(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Manpower is for HR." };
  const message = String(args.q ?? "");
  const tz = (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  const yearHit = message.match(/\b(20\d{2})\b/);
  const year = yearHit ? Number(yearHit[1]) : Number(today.slice(0, 4));
  const deptHint = String(args.department ?? "")
    .trim()
    .replace(/\b(open|headcount|manpower|plan|for|the|in)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim() ||
    parsePersonQuery(
      message.replace(/\b(20\d{2}|headcount|manpower|open|plan)\b/gi, " ")
    );

  const deptWhere =
    deptHint.length >= 2
      ? {
          OR: [
            { name: { contains: deptHint, mode: "insensitive" as const } },
            { code: { contains: deptHint, mode: "insensitive" as const } },
          ],
        }
      : {};

  const [plans, actuals] = await Promise.all([
    db.manpowerPlan.findMany({
      where: {
        year,
        ...companyTenantWhere(ctx.companyId),
        ...(deptHint.length >= 2 ? { department: deptWhere } : {}),
      },
      select: {
        plannedHeadcount: true,
        status: true,
        department: { select: { id: true, name: true } },
        position: { select: { id: true, title: true } },
      },
      take: 12,
    }),
    db.employee.groupBy({
      by: ["departmentId", "positionId"],
      where: { status: "ACTIVE", ...employeeTenantWhere(ctx.companyId) },
      _count: { _all: true },
    }),
  ]);

  const actualMap = new Map(
    actuals.map((a) => [`${a.departmentId}:${a.positionId}`, a._count._all])
  );

  if (plans.length === 0 && deptHint.length >= 2) {
    const dept = await db.department.findFirst({
      where: { isActive: true, ...companyTenantWhere(ctx.companyId), ...deptWhere },
      select: { id: true, name: true },
    });
    if (!dept) return { ok: true, text: `No department matched “${deptHint}”.` };
    const active = actuals
      .filter((a) => a.departmentId === dept.id)
      .reduce((s, a) => s + a._count._all, 0);
    return {
      ok: true,
      text: `${dept.name} ${year}: ${active} active employees. No manpower plan rows. Add one on Manpower Planning.`,
    };
  }
  if (plans.length === 0) {
    return {
      ok: true,
      text: `${year}: no manpower plans. Open /dashboard/manpower to add one.`,
    };
  }
  const lines = plans.map((p) => {
    const filled = actualMap.get(`${p.department.id}:${p.position.id}`) ?? 0;
    const gap = p.plannedHeadcount - filled;
    const open = gap > 0 ? `, open ${gap}` : gap < 0 ? `, over by ${-gap}` : ", filled";
    return `${p.department.name} ${p.position.title}: ${filled}/${p.plannedHeadcount}${open}`;
  });
  return {
    ok: true,
    text: `${year} manpower${deptHint ? ` · ${deptHint}` : ""}.\n${lines.join("\n")}`,
  };
}

export async function previewMoveApplicant(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Recruitment moves are for HR." };
  const message = String(args.q ?? "");
  const name = String(args.name ?? parsePersonQuery(message)).trim();
  const stage =
    String(args.status ?? parseApplicantStage(message) ?? "").toUpperCase() ||
    "";
  if (name.length < 2) {
    return {
      ok: false,
      text: "Which applicant? Example: Move Ali to interview. Or: Schedule Ali interview tomorrow.",
    };
  }
  const apps = await db.application.findMany({
    where: {
      candidateName: { contains: name, mode: "insensitive" },
      jobPosting: {
        OR: [
          { companyId: ctx.companyId },
          { department: { companyId: ctx.companyId } },
        ],
      },
    },
    select: {
      id: true,
      candidateName: true,
      candidateEmail: true,
      status: true,
      jobPosting: { select: { title: true } },
    },
    take: 5,
  });
  if (apps.length === 0) {
    return { ok: true, text: `No applicant matched “${name}”.` };
  }
  if (apps.length > 1) {
    return {
      ok: true,
      text: `More than one applicant: ${apps
        .map((a) => `${a.candidateName} · ${a.jobPosting.title} (${a.status})`)
        .join("; ")}.`,
    };
  }
  const app = apps[0];
  const tz = (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  const dates = parseDateRange(message, today);
  const wantsSchedule = /\b(schedule|interview)\b/i.test(message) && !!dates.from;
  const nextStatus = stage || (wantsSchedule ? "INTERVIEW" : "");
  if (!nextStatus) {
    return {
      ok: false,
      text: `Move ${app.candidateName} where? screening, interview, technical, offer, hired, or rejected.`,
    };
  }
  if (wantsSchedule && dates.from) {
    const when = `${dates.from}T10:00:00`;
    const preview = `Schedule HR interview for ${app.candidateName} (${app.jobPosting.title}) on ${dates.from} 10:00, and set stage INTERVIEW.`;
    return {
      ok: true,
      text: preview + " Confirm to save.",
      confirm: {
        tool: "move_applicant",
        args: {
          applicationId: app.id,
          status: "INTERVIEW",
          scheduledAt: when,
        },
        preview,
      },
    };
  }
  const hireBit =
    nextStatus === "HIRED"
      ? " If that email is new, this also creates an employee login (temp password shown after Confirm)."
      : "";
  const preview = `Move ${app.candidateName} on ${app.jobPosting.title} from ${app.status} → ${nextStatus}.${hireBit}`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "move_applicant",
      args: { applicationId: app.id, status: nextStatus },
      preview,
    },
  };
}

export async function executeMoveApplicant(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Recruitment moves are for HR." };
  const applicationId = String(args.applicationId ?? "");
  const status = String(args.status ?? "").toUpperCase();
  const scheduledAt = args.scheduledAt ? String(args.scheduledAt) : "";
  if (!applicationId || !status) {
    return { ok: false, text: "Applicant details are incomplete." };
  }
  if (scheduledAt) {
    const saved = await scheduleInterview({
      companyId: ctx.companyId,
      applicationId,
      scheduledAt,
      type: "HR",
    });
    if (!saved.ok) return { ok: false, text: saved.message };
    return {
      ok: true,
      text: `Interview booked and stage set to INTERVIEW.`,
    };
  }
  const saved = await patchApplicationStatus({
    companyId: ctx.companyId,
    applicationId,
    status,
  });
  if (!saved.ok) return { ok: false, text: saved.message };
  const hireBit =
    saved.hiredEmployee && saved.temporaryPassword
      ? ` Hired as ${saved.hiredEmployee.empCode}. Temporary password: ${saved.temporaryPassword}. ${saved.loginHint}`
      : "";
  return {
    ok: true,
    text: `${saved.app.candidateName} is now ${saved.app.status}.${hireBit}`,
  };
}

export async function previewStartReview(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Performance reviews are for HR." };
  const message = String(args.q ?? "");
  const name = String(args.name ?? parsePersonQuery(message)).trim();
  if (name.length < 2) {
    return {
      ok: false,
      text: "Who should be reviewed? Example: Start Q3 review for Ali.",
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
  if (people.length === 0) return { ok: true, text: `No employee matched “${name}”.` };
  if (people.length > 1) {
    return {
      ok: true,
      text: `More than one person: ${people.map((p) => label(p)).join("; ")}.`,
    };
  }
  const reviewerId = await myEmployeeId(ctx);
  if (!reviewerId) {
    return {
      ok: false,
      text: "Your login has no employee profile, so you cannot be the reviewer. Add your profile first.",
    };
  }
  const tz = (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  const parsed = parseReviewPeriod(message, today);
  const period = String(args.period ?? parsed.period);
  const type = String(args.type ?? parsed.type);
  const emp = people[0];
  const preview = `Start ${type.toLowerCase()} review ${period} for ${label(emp)}. You are the reviewer. Status PENDING — scores can be filled on Performance.`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "start_review",
      args: {
        employeeId: emp.id,
        reviewerId,
        period,
        type,
      },
      preview,
    },
  };
}

export async function executeStartReview(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Performance reviews are for HR." };
  const employeeId = String(args.employeeId ?? "");
  const reviewerId = String(args.reviewerId ?? "");
  const period = String(args.period ?? "");
  if (!employeeId || !reviewerId || !period) {
    return { ok: false, text: "Review details are incomplete." };
  }
  const saved = await createPerformanceReview({
    companyId: ctx.companyId,
    employeeId,
    reviewerId,
    period,
    type: String(args.type ?? "QUARTERLY"),
  });
  if (!saved.ok) return { ok: false, text: saved.message };
  return {
    ok: true,
    text: `Review ${saved.review.period} is created (${saved.review.status}). Open /dashboard/performance to add scores.`,
  };
}

export async function trainingStatus(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Training is for HR." };
  const message = String(args.q ?? "");
  const wantCompleted = /\bcompleted\b/i.test(message);
  const titleQ = String(args.course ?? "")
    .trim()
    .replace(/\b(who|completed|training|course|enrolled|enrollments?)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim() ||
    parsePersonQuery(
      message.replace(/\b(who|completed|training|course|enrolled)\b/gi, " ")
    );

  const courses = await db.trainingCourse.findMany({
    where: {
      ...companyTenantWhere(ctx.companyId),
      ...(titleQ.length >= 2
        ? { title: { contains: titleQ, mode: "insensitive" as const } }
        : {}),
    },
    orderBy: { startDate: "desc" },
    take: 8,
    select: {
      title: true,
      status: true,
      _count: { select: { enrollments: true } },
      enrollments: {
        where: wantCompleted ? { status: "COMPLETED" } : undefined,
        take: 8,
        select: {
          status: true,
          employee: { select: { firstName: true, lastName: true, empCode: true } },
        },
      },
    },
  });
  if (courses.length === 0) {
    return {
      ok: true,
      text: titleQ
        ? `No course matched “${titleQ}”.`
        : "No training courses yet. Add one on Training.",
    };
  }
  if (titleQ && courses.length === 1) {
    const c = courses[0];
    if (c.enrollments.length === 0) {
      return {
        ok: true,
        text: wantCompleted
          ? `${c.title}: nobody marked completed (${c._count.enrollments} enrolled).`
          : `${c.title}: no enrollments yet.`,
      };
    }
    const lines = c.enrollments.map(
      (e) => `${label(e.employee)} · ${e.status}`
    );
    return {
      ok: true,
      text: `${c.title}${wantCompleted ? " completed" : ""}: ${c._count.enrollments} enrolled.\n${lines.join("\n")}`,
    };
  }
  const lines = courses.map(
    (c) => `${c.title} (${c.status}): ${c._count.enrollments} enrolled`
  );
  return {
    ok: true,
    text: `${courses.length} course${courses.length === 1 ? "" : "s"}.\n${lines.join("\n")}`,
  };
}

export async function previewStartSeparation(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Separation is for HR." };
  const message = String(args.q ?? "");
  const name = String(args.name ?? parsePersonQuery(message)).trim();
  if (name.length < 2) {
    return {
      ok: false,
      text: "Whose exit? Example: Start exit for EMP012.",
    };
  }
  const people = await db.employee.findMany({
    where: {
      ...employeeTenantWhere(ctx.companyId),
      ...nameWhere(name),
    },
    select: { id: true, firstName: true, lastName: true, empCode: true, status: true },
    take: 5,
  });
  if (people.length === 0) return { ok: true, text: `No employee matched “${name}”.` };
  if (people.length > 1) {
    return {
      ok: true,
      text: `More than one person: ${people.map((p) => label(p)).join("; ")}.`,
    };
  }
  const emp = people[0];
  if (emp.status === "TERMINATED") {
    return { ok: false, text: `${label(emp)} is already terminated.` };
  }
  const tz = (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  const dates = parseDateRange(message, today);
  const lastWorkingDate = String(
    args.lastWorkingDate ?? dates.from ?? addDaysKey(today, 30)
  );
  const noticePeriod =
    args.noticePeriod != null ? Number(args.noticePeriod) : 30;
  const separationType = String(
    args.separationType ?? parseSeparationType(message)
  );
  const reason = String(args.reason ?? parseReviewNote(message) ?? "").slice(0, 1000);
  const suggested = await suggestSeparationSettlement({
    companyId: ctx.companyId,
    employeeId: emp.id,
    noticePeriod,
  });
  if (!suggested.ok) return { ok: false, text: suggested.message };
  const preview = `Start ${separationType.replace(/_/g, " ").toLowerCase()} for ${label(emp)}. Last day ${lastWorkingDate}, notice ${noticePeriod}d. Suggested F&F ${formatCurrency(suggested.settlementAmount)} (${suggested.unusedPaidLeaveDays} unused paid leave days). This marks them TERMINATED and turns login off — not a permanent delete.`;
  return {
    ok: true,
    text: preview + " Confirm to save on Separation.",
    confirm: {
      tool: "start_separation",
      args: {
        employeeId: emp.id,
        separationType,
        lastWorkingDate,
        noticePeriod,
        reason,
        settlementAmount: suggested.settlementAmount,
      },
      preview,
    },
  };
}

export async function executeStartSeparation(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Separation is for HR." };
  const employeeId = String(args.employeeId ?? "");
  const lastWorkingDate = String(args.lastWorkingDate ?? "");
  const separationType = String(args.separationType ?? "RESIGNATION");
  if (!employeeId || !lastWorkingDate) {
    return { ok: false, text: "Exit details are incomplete." };
  }
  const saved = await createExitRecord({
    companyId: ctx.companyId,
    employeeId,
    separationType,
    lastWorkingDate,
    noticePeriod: args.noticePeriod != null ? Number(args.noticePeriod) : 30,
    reason: String(args.reason ?? "") || null,
    settlementAmount:
      args.settlementAmount != null ? Number(args.settlementAmount) : null,
  });
  if (!saved.ok) return { ok: false, text: saved.message };
  return {
    ok: true,
    text: `Exit started (${saved.record.separationType}). Suggested settlement ${formatCurrency(saved.record.settlementAmount ?? 0)}. Employee is terminated; login is off. Open /dashboard/separation.`,
  };
}
