import { db } from "@/lib/db";
import {
  employeeTenantWhere,
  companyTenantWhere,
  getCompanyForTenant,
} from "@/lib/tenant";
import { hasAnyRole, APPROVER_ROLES, HR_ROLES } from "@/lib/rbac";
import { parseLocalDateKey, toLocalDateKey } from "@/lib/dates";
import {
  ATTENDANCE_BULK_MAX,
  markCompanyAttendanceBulk,
} from "@/lib/attendance-bulk";
import {
  createCompanyDepartment,
  createCompanyHoliday,
  createCompanyLeaveType,
} from "@/lib/org-setup-actions";
import type { AgentContext, ToolOutcome } from "./types";
import {
  companyTodayKey,
  normalizeChat,
  parseAttendanceStatus,
  parseDateRange,
  parsePersonQuery,
} from "./parse";
import { label, nameWhere } from "./hr-approvals";

const MARK_STATUSES = [
  "PRESENT",
  "ABSENT",
  "LATE",
  "WORK_FROM_HOME",
  "HALF_DAY",
] as const;

function canApprove(ctx: AgentContext) {
  return hasAnyRole(ctx.role, APPROVER_ROLES);
}

function canHr(ctx: AgentContext) {
  return hasAnyRole(ctx.role, HR_ROLES);
}

function wantsEveryone(message: string) {
  return /\b(all|everyone|entire team|whole (company|team)|every employee)\b/.test(
    normalizeChat(message)
  );
}

function wantsDepartmentScope(message: string) {
  return /\b(department|dept)\b/.test(normalizeChat(message));
}

function isHolidayWrite(message: string) {
  return /\b(add|create|new)\b/.test(normalizeChat(message));
}

async function matchDepartments(companyId: string, hint: string) {
  const q = hint.trim();
  if (q.length < 2) return [];
  return db.department.findMany({
    where: {
      isActive: true,
      ...companyTenantWhere(companyId),
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { code: { contains: q, mode: "insensitive" } },
      ],
    },
    select: { id: true, name: true, code: true },
    take: 5,
  });
}

function deptHintFromMark(message: string): string {
  const m = normalizeChat(message);
  const afterDept = m.match(
    /\b(?:department|dept)\s+(?:of\s+|named\s+)?(.+?)(?:\s+(?:present|absent|late|wfh|work from home|half[ -]?day|today|tomorrow)|$)/
  );
  if (afterDept?.[1]) {
    return afterDept[1].replace(/\b(the|all|in)\b/g, " ").trim();
  }
  const inDept = m.match(
    /\bin\s+(.+?)(?:\s+(?:department|dept|present|absent|late|wfh|today)|$)/
  );
  if (inDept?.[1]) {
    return inDept[1].replace(/\b(the|all)\b/g, " ").trim();
  }
  return parsePersonQuery(message);
}

function holidayDraft(message: string, todayKey: string) {
  const dates = parseDateRange(message, todayKey);
  const isRecurring = /\b(every year|recurring|annual)\b/.test(
    normalizeChat(message)
  );
  const name = message
    .replace(
      /\b(add|create|new|please|a|an|the|company|holiday|holidays|on|for|recurring|every year|annual)\b/gi,
      " "
    )
    .replace(/\d{4}-\d{2}-\d{2}/g, " ")
    .replace(/\d{1,2}\s+[A-Za-z]{3,9}(?:\s+\d{4})?/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return {
    name: name || "Holiday",
    date: dates.from,
    isRecurring,
  };
}

function departmentDraft(message: string) {
  const codeHit = message.match(/\bcode\s+([A-Za-z0-9_-]{2,12})\b/i);
  const name = message
    .replace(
      /\b(add|create|new|please|a|an|the|department|dept|named|called|with)\b/gi,
      " "
    )
    .replace(/\bcode\s+[A-Za-z0-9_-]{2,12}\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { name, code: codeHit?.[1]?.toUpperCase() ?? "" };
}

function leaveTypeDraft(message: string) {
  const daysHit = message.match(/(\d+)\s*days?/i);
  const m = normalizeChat(message);
  const unpaid = /\b(unpaid|without pay|un-?paid)\b/.test(m);
  const paid = /\bpaid\b/.test(m) && !unpaid;
  const name = message
    .replace(
      /\b(add|create|new|please|a|an|the|leave|type|types|named|called|days?|paid|unpaid|without pay)\b/gi,
      " "
    )
    .replace(/\d+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return {
    name,
    daysAllowed: daysHit ? Number(daysHit[1]) : 15,
    isPaid: unpaid ? false : paid ? true : true,
  };
}

async function countLeaveOnDate(
  employeeIds: string[],
  dateKey: string
): Promise<number> {
  if (employeeIds.length === 0) return 0;
  const day = parseLocalDateKey(dateKey);
  const dayEnd = new Date(day);
  dayEnd.setHours(23, 59, 59, 999);
  const rows = await db.leaveRequest.findMany({
    where: {
      employeeId: { in: employeeIds },
      status: "APPROVED",
      fromDate: { lte: dayEnd },
      toDate: { gte: day },
    },
    select: { employeeId: true },
  });
  return new Set(rows.map((r) => r.employeeId)).size;
}

async function confirmBulk(
  ctx: AgentContext,
  opts: {
    employeeIds: string[];
    names: string[];
    dateKey: string;
    status: string;
    scopeLabel: string;
  }
): Promise<ToolOutcome> {
  if (opts.employeeIds.length > ATTENDANCE_BULK_MAX) {
    return {
      ok: false,
      text: `${opts.scopeLabel} has ${opts.employeeIds.length} people. Bulk mark is capped at ${ATTENDANCE_BULK_MAX}. Use Attendance bulk on the page, or a smaller team.`,
    };
  }
  const skippedLeave = await countLeaveOnDate(opts.employeeIds, opts.dateKey);
  const sample =
    opts.names.length <= 8
      ? opts.names.join("; ")
      : `${opts.names.slice(0, 8).join("; ")}; and ${opts.names.length - 8} more`;
  const leaveNote =
    skippedLeave > 0
      ? ` ${skippedLeave} on approved leave will be skipped.`
      : "";
  const preview = `Mark ${opts.employeeIds.length} people in ${opts.scopeLabel} ${opts.status} on ${opts.dateKey}.${leaveNote}`;
  return {
    ok: true,
    text: `${preview} ${sample}. Confirm to save — same as Attendance bulk mark.`,
    confirm: {
      tool: "bulk_mark_attendance",
      args: {
        employeeIds: opts.employeeIds,
        date: opts.dateKey,
        status: opts.status,
      },
      preview,
    },
  };
}

export async function previewBulkMarkAttendance(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canApprove(ctx)) {
    return { ok: false, text: "You cannot bulk-mark attendance." };
  }
  const tz = (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  const message = String(args.q ?? "");
  const parsed = parseDateRange(message, today);
  const dateKey = String(args.date ?? parsed.from ?? today);
  const status = String(
    args.status ?? parseAttendanceStatus(message) ?? "PRESENT"
  ).toUpperCase();
  if (!MARK_STATUSES.includes(status as (typeof MARK_STATUSES)[number])) {
    return {
      ok: false,
      text: "Status must be present, absent, late, work from home, or half day.",
    };
  }

  if (wantsEveryone(message) || String(args.scope ?? "") === "all") {
    const people = await db.employee.findMany({
      where: {
        status: "ACTIVE",
        ...employeeTenantWhere(ctx.companyId),
      },
      select: { id: true, firstName: true, lastName: true, empCode: true },
      orderBy: { firstName: "asc" },
      take: ATTENDANCE_BULK_MAX + 1,
    });
    if (people.length === 0) {
      return { ok: false, text: "No active employees to mark." };
    }
    return confirmBulk(ctx, {
      employeeIds: people.map((p) => p.id),
      names: people.map((p) => label(p)),
      dateKey,
      status,
      scopeLabel: "the company",
    });
  }

  const hint = String(args.department ?? deptHintFromMark(message)).trim();
  if (hint.length < 2) {
    return {
      ok: false,
      text: "Which team? Example: Mark Sales present today. Or Mark all present today.",
    };
  }
  const depts = await matchDepartments(ctx.companyId, hint);
  if (depts.length === 0) {
    return {
      ok: true,
      text: `No department matched “${hint}”. To mark one person: Mark Ali present today.`,
    };
  }
  if (depts.length > 1) {
    return {
      ok: true,
      text: `More than one department. Use the exact name: ${depts
        .map((d) => `${d.name} (${d.code})`)
        .join("; ")}.`,
    };
  }
  const dept = depts[0];
  const people = await db.employee.findMany({
    where: {
      status: "ACTIVE",
      departmentId: dept.id,
      ...employeeTenantWhere(ctx.companyId),
    },
    select: { id: true, firstName: true, lastName: true, empCode: true },
    orderBy: { firstName: "asc" },
    take: ATTENDANCE_BULK_MAX + 1,
  });
  if (people.length === 0) {
    return { ok: false, text: `${dept.name} has no active employees.` };
  }
  return confirmBulk(ctx, {
    employeeIds: people.map((p) => p.id),
    names: people.map((p) => label(p)),
    dateKey,
    status,
    scopeLabel: dept.name,
  });
}

/** If “Mark Sales present” is a department (not a person), Confirm bulk instead. */
export async function maybeBulkFromSingleMark(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome | null> {
  if (!canApprove(ctx)) return null;
  const message = String(args.q ?? "");
  if (wantsEveryone(message) || wantsDepartmentScope(message)) {
    return previewBulkMarkAttendance(ctx, args);
  }
  const q = String(args.name ?? parsePersonQuery(message)).trim();
  if (q.length < 2) return null;
  const [depts, people] = await Promise.all([
    matchDepartments(ctx.companyId, q),
    db.employee.findMany({
      where: {
        ...employeeTenantWhere(ctx.companyId),
        status: { notIn: ["TERMINATED"] },
        ...nameWhere(q),
      },
      select: { id: true, firstName: true, lastName: true, empCode: true },
      take: 5,
    }),
  ]);
  if (depts.length === 1 && people.length === 1) {
    return {
      ok: true,
      text: `“${q}” matches department ${depts[0].name} and ${label(people[0])}. Say “Mark ${depts[0].name} department present” or “Mark ${people[0].empCode} present”.`,
    };
  }
  if (depts.length > 1 && people.length === 0) {
    return {
      ok: true,
      text: `More than one department. Use the exact name: ${depts
        .map((d) => `${d.name} (${d.code})`)
        .join("; ")}.`,
    };
  }
  if (depts.length === 1 && people.length === 0) {
    return previewBulkMarkAttendance(ctx, { ...args, department: depts[0].name });
  }
  return null;
}

export async function executeBulkMarkAttendance(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canApprove(ctx)) {
    return { ok: false, text: "You cannot bulk-mark attendance." };
  }
  const rawIds = args.employeeIds;
  const employeeIds = Array.isArray(rawIds)
    ? rawIds.map((id) => String(id)).filter(Boolean)
    : [];
  const dateKey = String(args.date ?? "");
  const status = String(args.status ?? "PRESENT").toUpperCase();
  if (employeeIds.length === 0 || !dateKey) {
    return { ok: false, text: "Missing people or date for bulk mark." };
  }
  const result = await markCompanyAttendanceBulk({
    companyId: ctx.companyId,
    employeeIds,
    date: dateKey,
    status,
    notes: "Marked via EmpHCM assistant",
  });
  if (!result.ok) return { ok: false, text: result.message };
  const leave =
    result.skippedLeave > 0
      ? ` Skipped ${result.skippedLeave} on approved leave.`
      : "";
  return {
    ok: true,
    text: `Marked ${result.marked} ${result.status} for ${dateKey}.${leave}`,
  };
}

function clock(d: Date | null | undefined, tz: string) {
  if (!d) return "—";
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: tz,
  });
}

export async function biometricStatus(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const tz =
    (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  const message = String(args.q ?? "");
  const parsed = parseDateRange(message, today);
  const dateKey = String(args.date ?? parsed.from ?? today);
  const day = parseLocalDateKey(dateKey);
  const dayEnd = new Date(day);
  dayEnd.setHours(23, 59, 59, 999);
  const rawName = String(args.name ?? parsePersonQuery(message)).trim();
  const junkName =
    /^(punches?|devices?|unmatched|biometric|physical|attendance|gate|today|employee|employees|any)$/i.test(
      rawName
    );
  const name = junkName ? "" : rawName;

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
        text: `More than one person. Use a full name or code: ${people
          .map((p) => label(p))
          .join("; ")}.`,
      };
    }
    const emp = people[0];
    const [row, punches] = await Promise.all([
      db.physicalAttendance.findFirst({
        where: { companyId: ctx.companyId, employeeId: emp.id, date: day },
        select: {
          status: true,
          checkIn: true,
          checkOut: true,
          source: true,
          device: { select: { name: true, location: true } },
        },
      }),
      db.biometricPunch.findMany({
        where: {
          companyId: ctx.companyId,
          employeeId: emp.id,
          punchedAt: { gte: day, lte: dayEnd },
        },
        select: { punchedAt: true, punchType: true, matched: true },
        orderBy: { punchedAt: "asc" },
        take: 8,
      }),
    ]);
    if (!row && punches.length === 0) {
      return {
        ok: true,
        text: `No biometric / physical punch for ${label(emp)} on ${dateKey}. Open Physical Attendance.`,
      };
    }
    const device = row?.device
      ? `${row.device.name}${row.device.location ? ` (${row.device.location})` : ""}`
      : "device";
    const punchBits = punches
      .map((p) => `${p.punchType} ${clock(p.punchedAt, tz)}`)
      .join(", ");
    const phys = row
      ? `Physical ${row.status}: in ${clock(row.checkIn, tz)}, out ${clock(row.checkOut, tz)} via ${device}${row.source ? ` [${row.source}]` : ""}.`
      : "No physical attendance row.";
    return {
      ok: true,
      text: `${label(emp)} on ${dateKey}. ${phys}${punchBits ? ` Punches: ${punchBits}.` : ""}`,
    };
  }

  const [physCount, unmatchedToday, unmatchedAll, devices] = await Promise.all([
    db.physicalAttendance.count({
      where: { companyId: ctx.companyId, date: day },
    }),
    db.biometricPunch.count({
      where: {
        companyId: ctx.companyId,
        matched: false,
        punchedAt: { gte: day, lte: dayEnd },
      },
    }),
    db.biometricPunch.count({
      where: { companyId: ctx.companyId, matched: false },
    }),
    db.biometricDevice.count({
      where: { companyId: ctx.companyId, isActive: true },
    }),
  ]);
  return {
    ok: true,
    text: `${dateKey}: ${physCount} physical attendance row(s), ${unmatchedToday} unmatched punch(es) today (${unmatchedAll} all-time), ${devices} active device(s). Open /dashboard/attendance/physical. Ask “Did Ali punch in?” for one person.`,
  };
}

async function listUpcomingHolidays(
  ctx: AgentContext,
  todayKey: string
): Promise<string> {
  const day = parseLocalDateKey(todayKey);
  const rows = await db.holiday.findMany({
    where: { companyId: ctx.companyId, date: { gte: day } },
    orderBy: { date: "asc" },
    take: 10,
    select: { name: true, date: true, isRecurring: true },
  });
  if (rows.length === 0) {
    return "No upcoming holidays. Example: Add holiday 24 Dec Eid.";
  }
  return `Upcoming holidays: ${rows
    .map(
      (h) =>
        `${h.name} ${toLocalDateKey(h.date)}${h.isRecurring ? " (yearly)" : ""}`
    )
    .join("; ")}.`;
}

export async function previewAddHoliday(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can add holidays." };
  const tz =
    (await getCompanyForTenant(ctx.companyId))?.timezone ?? "Asia/Karachi";
  const today = companyTodayKey(tz);
  const message = String(args.q ?? "");
  const list = await listUpcomingHolidays(ctx, today);
  if (!isHolidayWrite(message)) {
    return { ok: true, text: `${list} To add one: Add holiday 24 Dec Eid.` };
  }
  const parsed = holidayDraft(message, today);
  const dateKey = String(args.date ?? parsed.date ?? "");
  const name = String(args.name ?? parsed.name).trim() || "Holiday";
  const isRecurring = Boolean(args.isRecurring ?? parsed.isRecurring);
  if (!dateKey) {
    return {
      ok: false,
      text: `Which date? Example: Add holiday 24 Dec Eid. ${list}`,
    };
  }
  const preview = `Add holiday “${name}” on ${dateKey}${isRecurring ? " (repeats yearly)" : ""}.`;
  return {
    ok: true,
    text: `${preview} Confirm to save — same as Settings → Holidays. ${list}`,
    confirm: {
      tool: "add_holiday",
      args: { name, date: dateKey, isRecurring },
      preview,
    },
  };
}

export async function executeAddHoliday(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can add holidays." };
  const result = await createCompanyHoliday({
    companyId: ctx.companyId,
    name: String(args.name ?? "Holiday"),
    date: String(args.date ?? ""),
    isRecurring: Boolean(args.isRecurring),
  });
  if (!result.ok) return { ok: false, text: result.message };
  return {
    ok: true,
    text: `Holiday “${result.holiday.name}” saved for ${toLocalDateKey(result.holiday.date)}.`,
  };
}

export async function previewAddDepartment(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can add departments." };
  const message = String(args.q ?? "");
  const parsed = departmentDraft(message);
  const name = String(args.name ?? parsed.name).trim();
  const code = String(args.code ?? parsed.code).trim().toUpperCase();
  if (name.length < 2) {
    const existing = await db.department.findMany({
      where: { isActive: true, ...companyTenantWhere(ctx.companyId) },
      select: { name: true, code: true },
      orderBy: { name: "asc" },
      take: 8,
    });
    const hint =
      existing.length > 0
        ? ` Existing: ${existing.map((d) => `${d.name} (${d.code})`).join("; ")}.`
        : "";
    return {
      ok: false,
      text: `Which department? Example: Add department Quality.${hint}`,
    };
  }
  const preview = `Add department “${name}”${code ? ` code ${code}` : " (code from name)"}.`;
  return {
    ok: true,
    text: `${preview} Confirm to save — same as Settings → Departments.`,
    confirm: {
      tool: "add_department",
      args: { name, code: code || undefined },
      preview,
    },
  };
}

export async function executeAddDepartment(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can add departments." };
  const result = await createCompanyDepartment({
    companyId: ctx.companyId,
    name: String(args.name ?? ""),
    code: args.code ? String(args.code) : null,
  });
  if (!result.ok) return { ok: false, text: result.message };
  return {
    ok: true,
    text: `Department ${result.dept.name} (${result.dept.code}) created.`,
  };
}

export async function previewAddLeaveType(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can add leave types." };
  const message = String(args.q ?? "");
  const parsed = leaveTypeDraft(message);
  const name = String(args.name ?? parsed.name).trim();
  const daysAllowed = Number(args.daysAllowed ?? parsed.daysAllowed ?? 15);
  const isPaid =
    args.isPaid != null ? Boolean(args.isPaid) : parsed.isPaid;
  if (name.length < 2) {
    const existing = await db.leaveType.findMany({
      where: { isActive: true, ...companyTenantWhere(ctx.companyId) },
      select: { name: true, allowedDays: true, isPaid: true },
      orderBy: { name: "asc" },
      take: 8,
    });
    const hint =
      existing.length > 0
        ? ` Existing: ${existing
            .map(
              (t) =>
                `${t.name} ${t.allowedDays}d ${t.isPaid ? "paid" : "unpaid"}`
            )
            .join("; ")}.`
        : "";
    return {
      ok: false,
      text: `Which leave type? Example: Add leave type Hajj 15 days unpaid.${hint}`,
    };
  }
  const preview = `Add leave type “${name}”, ${daysAllowed} days, ${isPaid ? "paid" : "unpaid"}.`;
  return {
    ok: true,
    text: `${preview} Confirm to save — same as Settings → Leave types.`,
    confirm: {
      tool: "add_leave_type",
      args: { name, daysAllowed, isPaid },
      preview,
    },
  };
}

export async function executeAddLeaveType(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!canHr(ctx)) return { ok: false, text: "Only HR can add leave types." };
  const result = await createCompanyLeaveType({
    companyId: ctx.companyId,
    name: String(args.name ?? ""),
    daysAllowed: args.daysAllowed != null ? Number(args.daysAllowed) : 15,
    isPaid: args.isPaid != null ? Boolean(args.isPaid) : true,
  });
  if (!result.ok) return { ok: false, text: result.message };
  return {
    ok: true,
    text: `Leave type ${result.lt.name} created (${result.lt.allowedDays} days, ${result.lt.isPaid ? "paid" : "unpaid"}).`,
  };
}
