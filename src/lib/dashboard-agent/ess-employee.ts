import { db } from "@/lib/db";
import { getCompanyForTenant } from "@/lib/tenant";
import { toLocalDateKey, parseLocalDateKey } from "@/lib/dates";
import { countCommunityUnread, listCommunityChannels } from "@/lib/community";
import {
  PROFILE_FIELD_LABELS,
  type ProfileChangeFields,
} from "@/lib/profile-change-request";
import {
  submitExpenseClaim,
  submitProfileChange,
  submitRegularization,
  submitTicket,
  submitTravelRequest,
} from "@/lib/ess-actions";
import {
  findOpenAttendance,
  selfClockIn,
  selfClockOut,
} from "@/lib/attendance-self-punch";
import type { AgentContext, ToolOutcome } from "./types";
import { companyTodayKey, normalizeChat, parseDateRange } from "./parse";
import { workDateInKarachi } from "@/lib/task-submit";

async function myEmployeeId(ctx: AgentContext) {
  const me = await db.employee.findFirst({
    where: { userId: ctx.userId, user: { companyId: ctx.companyId } },
    select: { id: true },
  });
  return me?.id ?? null;
}

async function tzToday(ctx: AgentContext) {
  const company = await getCompanyForTenant(ctx.companyId);
  return companyTodayKey(company?.timezone ?? "Asia/Karachi");
}

function needMe(): ToolOutcome {
  return { ok: false, text: "No employee profile is linked to your account." };
}

function argStr(args: Record<string, unknown>, key: string) {
  const v = args[key];
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return "";
}

function argNum(args: Record<string, unknown>, key: string) {
  const v = args[key];
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/,/g, "").trim());
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function toHHMM(raw: string): string | null {
  const m = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  const ap = m[3]?.toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

function parseClockTimes(message: string): {
  checkIn?: string;
  checkOut?: string;
} {
  const range = message.match(
    /(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:to|-|–|—)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i
  );
  if (range) {
    const checkIn = toHHMM(range[1]);
    const checkOut = toHHMM(range[2]);
    return {
      ...(checkIn ? { checkIn } : {}),
      ...(checkOut ? { checkOut } : {}),
    };
  }
  const inHit = message.match(
    /\b(?:check[- ]?in|in(?:\s+time)?)\s*(?:at\s*)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i
  );
  const outHit = message.match(
    /\b(?:check[- ]?out|out(?:\s+time)?)\s*(?:at\s*)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i
  );
  const checkIn = inHit ? toHHMM(inHit[1]) : null;
  const checkOut = outHit ? toHHMM(outHit[1]) : null;
  return {
    ...(checkIn ? { checkIn } : {}),
    ...(checkOut ? { checkOut } : {}),
  };
}

function parseCreditHours(message: string) {
  const hit = message.match(
    /\b(?:credit(?:\s+hours?)?|hours?)\s*[:=]?\s*(\d{1,2}(?:\.\d+)?)/i
  );
  if (!hit) return null;
  const n = Number(hit[1]);
  return Number.isFinite(n) ? n : null;
}

function parseReasonType(message: string): string {
  const m = normalizeChat(message);
  if (/\b(seminar|training)\b/.test(m)) return "SEMINAR";
  if (/\b(system|app|slow|glitch|bug)\b/.test(m)) return "SYSTEM_ISSUE";
  if (/\b(official duty|off[- ]desk|client (visit|meeting)|meeting)\b/.test(m)) {
    return "OFFICIAL_DUTY";
  }
  if (/\b(manager|team lead|tl directed)\b/.test(m)) return "MANAGER_DIRECTED";
  if (/\b(missed punch|forgot|forget|didn't clock|did not clock)\b/.test(m)) {
    return "MISSED_PUNCH";
  }
  return "OTHER";
}

function parseExpenseCategory(message: string) {
  const m = normalizeChat(message);
  if (/\b(taxi|uber|fuel|petrol|flight|travel)\b/.test(m)) return "TRAVEL";
  if (/\b(food|lunch|dinner|meal)\b/.test(m)) return "FOOD";
  if (/\b(medical|clinic|pharmacy|hospital)\b/.test(m)) return "MEDICAL";
  if (/\b(hotel|stay|accommodation)\b/.test(m)) return "ACCOMMODATION";
  if (/\b(phone|internet|sim|communication)\b/.test(m)) return "COMMUNICATION";
  return "OTHER";
}

function parseTicketCategory(message: string) {
  const m = normalizeChat(message);
  if (/\b(laptop|wifi|password|email|it |vpn|printer|software)\b/.test(m)) {
    return "IT";
  }
  if (/\b(salary|leave|hr |letter|payslip)\b/.test(m)) return "HR";
  if (/\b(invoice|finance|payment)\b/.test(m)) return "FINANCE";
  if (/\b(ac|light|chair|desk|facility|facilities)\b/.test(m)) return "FACILITIES";
  return "ADMIN";
}

function parseTicketPriority(message: string) {
  const m = normalizeChat(message);
  if (/\b(critical|urgent|emergency)\b/.test(m)) return "CRITICAL";
  if (/\bhigh\b/.test(m)) return "HIGH";
  if (/\blow\b/.test(m)) return "LOW";
  return "MEDIUM";
}

function parseAmount(message: string) {
  const labeled = message.match(
    /(?:rs\.?|pkr|amount)\s*[:=]?\s*(\d+(?:\.\d{1,2})?)/i
  );
  if (labeled) {
    const n = Number(labeled[1]);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  const big = message.match(/\b(\d{3,}(?:\.\d{1,2})?)\b/);
  if (!big) return null;
  const n = Number(big[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseDestination(message: string) {
  const to = message.match(
    /\b(?:to|for)\s+([A-Za-z][A-Za-z\s]{1,40}?)(?:\s+(?:on|from|next|tomorrow|today|for|,|\.|$))/i
  );
  if (to?.[1]) return to[1].trim();
  const dest = message.match(/\b(?:destination|city)\s*[:=]\s*([^,.\n]+)/i);
  return dest?.[1]?.trim() || "";
}

function parseProfileDraft(
  args: Record<string, unknown>,
  message: string
): ProfileChangeFields {
  const proposed: ProfileChangeFields = {};
  const phoneArg = argStr(args, "phone");
  const addressArg = argStr(args, "address");
  const cityArg = argStr(args, "city");
  const countryArg = argStr(args, "country");
  const genderArg = argStr(args, "gender");
  if (phoneArg) proposed.phone = phoneArg;
  if (addressArg) proposed.address = addressArg;
  if (cityArg) proposed.city = cityArg;
  if (countryArg) proposed.country = countryArg;
  if (genderArg) proposed.gender = genderArg;

  if (!proposed.phone) {
    const phone = message.match(
      /\b(?:phone|mobile|number)\s*(?:is|:|to)?\s*(\+?\d[\d\s-]{8,18}\d)/i
    );
    if (phone) proposed.phone = phone[1].replace(/\s+/g, " ").trim();
  }
  if (!proposed.address) {
    const address = message.match(
      /\baddress\s*(?:is|:|to)?\s+(.{6,200}?)(?:\.|$)/i
    );
    if (address) proposed.address = address[1].trim();
  }
  if (!proposed.city) {
    const city = message.match(/\bcity\s*(?:is|:|to)?\s+([A-Za-z][A-Za-z\s]{1,40})/i);
    if (city) proposed.city = city[1].trim();
  }
  return proposed;
}

function profileDiffLine(proposed: ProfileChangeFields) {
  const bits: string[] = [];
  for (const key of ["phone", "address", "city", "country", "gender", "dateOfBirth"] as const) {
    if (proposed[key]) bits.push(`${PROFILE_FIELD_LABELS[key]} → ${proposed[key]}`);
  }
  return bits.join("; ");
}

function failFrom(saved: { message: string }): ToolOutcome {
  return { ok: false, text: saved.message };
}

type TaskAnswerRow = {
  title: string;
  status: string;
  dueDate: Date | null;
  priority: string;
  completedAt: Date | null;
  assigner: { firstName: string; lastName: string };
  description: string | null;
};

function formatTaskAnswer(question: string, rows: TaskAnswerRow[], context: {
  today: string;
  isToday: boolean;
  isOverdue: boolean;
  isCompleted: boolean;
  pendingOnly: boolean;
  countOnly: boolean;
  detail: boolean;
  specificTask: string;
  isInProgress: boolean;
  isReview: boolean;
  isTodo: boolean;
}) {
  if (!rows.length) {
    if (context.isToday) return "You have no tasks due today.";
    if (context.isOverdue) return "You have no overdue tasks.";
    if (context.isCompleted) return "You have no completed tasks.";
    if (context.isInProgress) return "You have no tasks in progress.";
    if (context.isReview) return "You have no tasks in review.";
    if (context.isTodo) return "You have no To Do tasks.";
    if (context.pendingOnly) return "You have no pending tasks.";
    if (context.specificTask) return `No assigned task matched "${context.specificTask}".`;
    return "No tasks are assigned to you right now.";
  }
  if (context.specificTask && rows.length > 1) {
    return `I found multiple assigned tasks matching "${context.specificTask}":\n${rows.map((r) => `• ${r.title}`).join("\n")}\nWhich one do you mean?`;
  }
  if (context.countOnly) {
    const label = context.isOverdue ? "overdue" : context.isCompleted ? "completed" : context.pendingOnly ? "pending" : "assigned";
    return `You have ${rows.length} ${label} task${rows.length === 1 ? "" : "s"}.`;
  }
  if (context.detail) {
    return rows.map((r) => {
      const due = r.dueDate ? `Due ${toLocalDateKey(r.dueDate)}` : "No due date";
      const completed = r.completedAt ? ` · completed ${toLocalDateKey(r.completedAt)}` : "";
      const by = `${r.assigner.firstName} ${r.assigner.lastName}`.trim();
      const lower = question.toLowerCase();
      if (/\b(who assigned|who sent|who gave|sender|assigner)\b/.test(lower)) return `${r.title} was assigned by ${by}.`;
      if (/\bwhen is\b|\bdue\b/.test(lower)) return `${r.title} is due ${r.dueDate ? toLocalDateKey(r.dueDate) : "not scheduled"}.`;
      return `${r.title}\n${r.description || "No task description is available."}\n${r.status} · ${r.priority} · ${due}${completed} · from ${by}`;
    }).join("\n\n");
  }
  const lines = rows.map((r) => {
    const due = r.dueDate ? ` due ${toLocalDateKey(r.dueDate)}` : "";
    const by = `${r.assigner.firstName} ${r.assigner.lastName}`.trim();
    return `${r.status}${due} · ${r.priority}: ${r.title} (from ${by})`;
  });
  const heading = context.isToday
    ? `You have ${rows.length} task${rows.length === 1 ? "" : "s"} due today:`
    : context.isOverdue
      ? `You have ${rows.length} overdue task${rows.length === 1 ? "" : "s"}:`
      : context.isInProgress
        ? `You have ${rows.length} task${rows.length === 1 ? "" : "s"} in progress:`
        : context.isReview
          ? `You have ${rows.length} task${rows.length === 1 ? "" : "s"} in review:`
          : context.isTodo
            ? `You have ${rows.length} To Do task${rows.length === 1 ? "" : "s"}:`
      : `${rows.length} task${rows.length === 1 ? "" : "s"} assigned to you:`;
  return `${heading}\n${lines.join("\n")}`;
}

export async function myTasks(
  ctx: AgentContext,
  args: Record<string, unknown> = {}
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const question = String(args.q ?? "");
  const lower = question.toLowerCase();
  const todayKey = await tzToday(ctx);
  const today = parseLocalDateKey(todayKey);
  const nextDay = new Date(today);
  nextDay.setDate(nextDay.getDate() + 1);
  const previousDay = new Date(today);
  previousDay.setDate(previousDay.getDate() - 1);
  const nextNextDay = new Date(nextDay);
  nextNextDay.setDate(nextNextDay.getDate() + 1);
  const isToday = /\b(today|aaj)\b/.test(lower);
  const isTomorrow = /\b(tomorrow|kal)\b/.test(lower);
  const isYesterday = /\b(yesterday)\b/.test(lower);
  const isUpcoming = /\b(upcoming|next tasks?|future tasks?)\b/.test(lower);
  const isThisWeek = /\b(this week|current week)\b/.test(lower);
  const isHighestPriority = /\b(highest priority|most important|top priority)\b/.test(lower);
  const isOverdue = /\b(overdue|past due|late tasks?)\b/.test(lower);
  const isCompleted = /\b(completed|complete|done)\b/.test(lower);
  const isInProgress = /\bin progress\b/.test(lower);
  const isReview = /\b(in review|review tasks?|under review)\b/.test(lower);
  const isTodo = /\b(to do|todo)\b/.test(lower);
  const pendingOnly =
    args.pending === true ||
    /\b(pending|open|to do|todo)\b/.test(lower);
  const detail =
    args.detail === true ||
    /\b(detail|details|describe|description|full|explain|submitted|when|who assigned|tell me about)\b/.test(lower);
  const countOnly = args.countOnly === true ||
    /\b(how many|count|kitne|kitni)\b/.test(lower);
  const taskHint = extractTaskHint(question);
  const isBroadTaskQuery = /\b(what are my tasks?|show (me )?(my )?(tasks?|task board)|list (my )?(tasks?|work)|pending tasks?|overdue tasks?|completed tasks?|in progress tasks?|review tasks?|to do tasks?|todo tasks?|tasks? due today|today'?s tasks?|new tasks?|upcoming tasks?|how many tasks?)\b/.test(lower);
  const specificTask = taskHint && !isBroadTaskQuery
    ? taskHint
    : "";
  const statusFilter = isCompleted
    ? { status: "DONE" }
    : isInProgress
      ? { status: "IN_PROGRESS" }
      : isReview
        ? { status: "REVIEW" }
        : isOverdue
          ? { status: { not: "DONE" } }
          : pendingOnly
            ? { status: { in: ["TODO", "IN_PROGRESS", "REVIEW"] } }
            : {};
  const dueDate = isToday
    ? { gte: today, lt: nextDay }
    : isTomorrow
      ? { gte: nextDay, lt: nextNextDay }
      : isYesterday
        ? { gte: previousDay, lt: today }
        : isThisWeek
          ? (() => {
              const weekStart = new Date(today);
              const day = weekStart.getDay();
              weekStart.setDate(weekStart.getDate() - (day === 0 ? 6 : day - 1));
              const weekEnd = new Date(weekStart);
              weekEnd.setDate(weekEnd.getDate() + 7);
              return { gte: weekStart, lt: weekEnd };
            })()
          : isUpcoming
            ? { gt: today }
        : isOverdue
          ? { lt: today }
          : undefined;
  const priority = /\b(critical priority)\b/.test(lower)
    ? "CRITICAL"
    : /\b(high priority)\b/.test(lower)
      ? "HIGH"
      : /\b(medium priority)\b/.test(lower)
      ? "MEDIUM"
      : /\b(low priority)\b/.test(lower)
        ? "LOW"
        : undefined;
  let rows = await db.task.findMany({
    where: {
      assigneeId: employeeId,
      companyId: ctx.companyId,
      ...(specificTask ? { title: { contains: specificTask, mode: "insensitive" } } : {}),
      ...statusFilter,
      ...(dueDate ? { dueDate } : {}),
      ...(priority ? { priority } : {}),
    },
    orderBy: isOverdue || isToday || isTomorrow || isUpcoming || isThisWeek ? { dueDate: "asc" } : { createdAt: "desc" },
    take: 12,
    select: {
      title: true,
      status: true,
      dueDate: true,
      priority: true,
      completedAt: true,
      assigner: { select: { firstName: true, lastName: true } },
      id: true,
      description: true,
    },
  });
  if (isHighestPriority && rows.length > 1) {
    const rank: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
    rows = [
      [...rows].sort((a, b) => (rank[b.priority] ?? 0) - (rank[a.priority] ?? 0))[0],
    ];
  }
  const text = formatTaskAnswer(question, rows, {
    today: todayKey,
    isToday,
    isOverdue,
    isCompleted,
    pendingOnly,
    countOnly,
    detail,
    specificTask,
    isInProgress,
    isReview,
    isTodo,
  });
  return {
    ok: true,
    text,
    data: {
      query: question,
      employeeId,
      today: todayKey,
      filters: { isToday, isOverdue, isCompleted, pendingOnly, specificTask, priority },
      tasks: rows.map((r) => ({
        title: r.title,
        status: r.status,
        dueDate: r.dueDate ? toLocalDateKey(r.dueDate) : null,
        priority: r.priority,
        assigner: `${r.assigner.firstName} ${r.assigner.lastName}`.trim(),
      })),
    },
  };
}

function extractTaskHint(question: string) {
  return question
    .replace(/\b(what is|what are|show me|show|tell me about|tell me|details?|of this|when is|who assigned me|who assigned|who sent|who gave|can i submit|submit|my|the|task|tasks|due|please)\b/gi, " ")
    .replace(/[?.!,]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

function taskTitleFromArgs(args: Record<string, unknown>) {
  const title = typeof args.title === "string" ? args.title.trim() : "";
  const q = String(args.q ?? "");
  const raw = title && title !== q ? title : q;
  const withoutCommand = raw
    .replace(/\s*:\s*(?:submi?t|submit|send|move)\s+(?:this\s+)?(?:task|work)\s*$/i, "")
    .replace(/^\s*(?:low|medium|high|critical)\s*:\s*/i, "")
    .trim();
  const beforeComma = withoutCommand.split(",")[0]?.trim() ?? withoutCommand;
  return beforeComma && beforeComma !== withoutCommand ? beforeComma : withoutCommand
    .replace(/\b(submit|send|move|this|task|work|into|to|the|review|section|for|manager)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function findOwnTask(ctx: AgentContext, args: Record<string, unknown>) {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return null;
  const hint = taskTitleFromArgs(args);
  if (!hint) return null;
  return db.task.findFirst({
    where: {
      assigneeId: employeeId,
      companyId: ctx.companyId,
      title: { contains: hint, mode: "insensitive" },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, status: true },
  });
}

export async function previewSubmitTask(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const task = await findOwnTask(ctx, args);
  if (!task) return { ok: false, text: "Which of your tasks should I submit? Please provide the task title." };
  if (["DONE", "CANCELLED"].includes(task.status)) {
    return { ok: false, text: `I cannot submit "${task.title}" because it is already ${task.status}.` };
  }
  return {
    ok: true,
    text: "Review this task submission, then Confirm.",
    confirm: {
      tool: "submit_task",
      args: { ...args, taskId: task.id, title: task.title },
      preview: `Submit "${task.title}" for manager review?`,
    },
  };
}

export async function executeSubmitTask(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const task = await findOwnTask(ctx, args);
  if (!task) return { ok: false, text: "Task not found. Please use the exact title of your assigned task." };
  const notes = typeof args.notes === "string" ? args.notes.trim() : "Submitted from EmpHCM chat.";
  const existing = await db.taskSubmission.findFirst({ where: { taskId: task.id, status: "PENDING" } });
  if (existing) {
    await db.taskSubmission.update({ where: { id: existing.id }, data: { notes, workDate: workDateInKarachi() } });
  } else {
    const employeeId = await myEmployeeId(ctx);
    if (!employeeId) return needMe();
    await db.taskSubmission.create({
      data: { companyId: ctx.companyId, taskId: task.id, submittedById: employeeId, workDate: workDateInKarachi(), notes, status: "PENDING" },
    });
  }
  await db.task.update({ where: { id: task.id }, data: { status: "REVIEW", completedAt: null } });
  const { revalidateModule } = await import("@/lib/revalidate");
  revalidateModule("tasks", [`/dashboard/tasks/${task.id}`, "/dashboard/tasks/daily"]);
  return { ok: true, text: `"${task.title}" was submitted for manager review.` };
}


export async function myTraining(ctx: AgentContext): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const rows = await db.employeeTraining.findMany({
    where: { employeeId },
    orderBy: { createdAt: "desc" },
    take: 12,
    select: {
      status: true,
      score: true,
      course: { select: { title: true, category: true, status: true } },
    },
  });
  if (rows.length === 0) {
    return { ok: true, text: "You are not enrolled in any training courses yet." };
  }
  const lines = rows.map((r) => {
    const score = r.score != null ? ` · score ${r.score}` : "";
    return `${r.course.title} (${r.course.category}) · ${r.status}${score}`;
  });
  return {
    ok: true,
    text: `Your training:\n${lines.join("\n")}`,
  };
}

export async function myReviews(
  ctx: AgentContext,
  args: Record<string, unknown> = {}
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const rows = await db.performanceReview.findMany({
    where: { employeeId, companyId: ctx.companyId },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: {
      period: true,
      type: true,
      status: true,
      kpiScore: true,
      behaviorScore: true,
      rating: true,
      overallScore: true,
      strengths: true,
      improvements: true,
      goals: true,
      reviewDate: true,
      reviewer: { select: { firstName: true, lastName: true } },
    },
  });
  if (rows.length === 0) {
    return { ok: true, text: "No performance reviews on your file yet." };
  }
  const question = String(args.q ?? "").toLowerCase();
  const asksFullReview = /\b(full|complete|all|entire|detail|details|show me everything)\b/.test(question);
  const asksOverall = /\b(overall|total)\b/.test(question) && /\b(score|rating|performance)\b/.test(question);
  const asksKpi = /\bkpi\b/.test(question);
  const asksBehavior = /\b(behavior|behaviour)\b/.test(question);
  const asksRating = /\brating|exceeds|meets|outstanding\b/.test(question);
  const asksStrengths = /\b(strength|strengths|strong point|good at)\b/.test(question);
  const asksImprovements = /\b(improvement|improve|weakness|weaknesses|better)\b/.test(question);
  const asksGoals = /\b(goal|goals|target|objective)\b/.test(question);
  const asksReviewer = /\b(reviewer|reviewed|who (did|has) .*review|review by)\b/.test(question);
  const requestedFields = [
    asksOverall,
    asksKpi,
    asksBehavior,
    asksRating,
    asksStrengths,
    asksImprovements,
    asksGoals,
    asksReviewer,
  ].filter(Boolean).length;
  if (asksFullReview) {
    const r = rows[0];
    const by = `${r.reviewer.firstName} ${r.reviewer.lastName}`.trim();
    const date = r.reviewDate ?? null;
    const dateText = date
      ? ` · ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
      : "";
    const lines = [
      `Latest performance review: ${r.period} · ${r.type} · ${r.status}${dateText}.`,
      `KPI score: ${r.kpiScore ?? "Not provided"}/5.`,
      `Behavior score: ${r.behaviorScore ?? "Not provided"}/5.`,
      `Overall score: ${r.overallScore ?? "Not provided"}/5.`,
      `Rating: ${r.rating ?? "Not provided"}.`,
      `Strengths: ${r.strengths?.trim() || "Not provided."}`,
      `Improvements: ${r.improvements?.trim() || "Not provided."}`,
      `Goals: ${r.goals?.trim() || "Not provided."}`,
      `Reviewer: ${by || "Not provided"}.`,
    ];
    return { ok: true, text: lines.join("\n") };
  }
  if (requestedFields > 0) {
    const r = rows[0];
    const lines: string[] = [];
    if (asksOverall) lines.push(`Overall performance score: ${r.overallScore ?? "Not provided"}/5.`);
    if (asksKpi) lines.push(`KPI score: ${r.kpiScore ?? "Not provided"}/5.`);
    if (asksBehavior) lines.push(`Behavior score: ${r.behaviorScore ?? "Not provided"}/5.`);
    if (asksRating) lines.push(`Performance rating: ${r.rating ?? "Not provided"}.`);
    if (asksStrengths) lines.push(`Strengths: ${r.strengths?.trim() || "Not provided."}`);
    if (asksImprovements) lines.push(`Improvements: ${r.improvements?.trim() || "Not provided."}`);
    if (asksGoals) lines.push(`Goals: ${r.goals?.trim() || "Not provided."}`);
    if (asksReviewer) {
      const by = `${r.reviewer.firstName} ${r.reviewer.lastName}`.trim();
      lines.push(`Performance reviewer: ${by || "Not provided"}.`);
    }
    return { ok: true, text: lines.join("\n") };
  }
  const lines = rows.map((r) => {
    const score = r.overallScore != null ? ` · ${r.overallScore}` : "";
    const rating = r.rating ? ` · ${r.rating}` : "";
    const by = `${r.reviewer.firstName} ${r.reviewer.lastName}`.trim();
    return `${r.period} ${r.type} · ${r.status}${rating}${score} (reviewer ${by})`;
  });
  return { ok: true, text: `Your reviews:\n${lines.join("\n")}` };
}

export async function myRequests(
  ctx: AgentContext,
  args: Record<string, unknown> = {}
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const asksThisMonth = /\b(this month|current month|is mahine|iss mahine)\b/i.test(
    String(args.q ?? "")
  );
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const [
    leaves,
    expenses,
    travels,
    tickets,
    regs,
    profiles,
    payslips,
  ] = await Promise.all([
    db.leaveRequest.findMany({
      where: {
        employeeId,
        ...(asksThisMonth
          ? { createdAt: { gte: monthStart, lt: monthEnd } }
          : { status: "PENDING" }),
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        fromDate: true,
        toDate: true,
        leaveType: { select: { name: true } },
      },
    }),
    db.expenseClaim.findMany({
      where: { employeeId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { title: true, amount: true, currency: true },
    }),
    db.travelRequest.findMany({
      where: { employeeId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { destination: true, departureDate: true },
    }),
    db.ticket.findMany({
      where: {
        employeeId,
        status: { in: ["OPEN", "IN_PROGRESS"] },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { title: true, status: true, priority: true },
    }),
    db.attendanceRegularizationRequest.findMany({
      where: { employeeId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { date: true, reasonType: true },
    }),
    db.profileChangeRequest.findMany({
      where: { employeeId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { createdAt: true },
    }),
    db.payslipRequest.findMany({
      where: { employeeId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { monthCount: true, reasonType: true },
    }),
  ]);

  const lines: string[] = [];
  for (const r of leaves) {
    lines.push(
      `Leave · ${r.leaveType.name} ${toLocalDateKey(r.fromDate)} → ${toLocalDateKey(r.toDate)}`
    );
  }
  for (const r of expenses) {
    lines.push(`Expense · ${r.title} ${r.currency} ${r.amount}`);
  }
  for (const r of travels) {
    lines.push(
      `Travel · ${r.destination} on ${toLocalDateKey(r.departureDate)}`
    );
  }
  for (const r of tickets) {
    lines.push(`Ticket · ${r.status} ${r.priority}: ${r.title}`);
  }
  for (const r of regs) {
    lines.push(`Missed punch · ${toLocalDateKey(r.date)} (${r.reasonType})`);
  }
  for (const r of profiles) {
    lines.push(`Profile change · submitted ${toLocalDateKey(r.createdAt)}`);
  }
  for (const r of payslips) {
    lines.push(`Official payslip · ${r.monthCount} month(s) (${r.reasonType})`);
  }
  if (lines.length === 0) {
    return {
      ok: true,
      text: asksThisMonth
        ? "You have not applied for any leave this month."
        : "You have no pending requests.",
    };
  }
  if (asksThisMonth) {
    return {
      ok: true,
      text: `You applied for ${leaves.length} leave request${leaves.length === 1 ? "" : "s"} this month.${leaves.length ? `\n${leaves.map((r) => `${r.leaveType.name} ${toLocalDateKey(r.fromDate)} → ${toLocalDateKey(r.toDate)}`).join("\n")}` : ""}`,
    };
  }
  return {
    ok: true,
    text: `Your pending requests:\n${lines.join("\n")}`,
  };
}

export async function myInbox(ctx: AgentContext, args: Record<string, unknown> = {}): Promise<ToolOutcome> {
  const [unreadCommunity, channels, notifications, unreadNotifs] =
    await Promise.all([
      countCommunityUnread(ctx.companyId, ctx.userId),
      listCommunityChannels(ctx.companyId, ctx.userId),
      db.userNotification.findMany({
        where: { userId: ctx.userId, companyId: ctx.companyId, readAt: null },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { title: true, message: true },
      }),
      db.userNotification.count({
        where: { userId: ctx.userId, companyId: ctx.companyId, readAt: null },
      }),
    ]);
  const channelHits = channels
    .filter((c) => c.joined && c.unreadCount > 0)
    .slice(0, 5)
    .map((c) => `#${c.name} (${c.unreadCount})`);
  const bits: string[] = [];
  if (unreadCommunity > 0) {
    bits.push(
      `${unreadCommunity} unread community message${unreadCommunity === 1 ? "" : "s"}${
        channelHits.length ? `: ${channelHits.join(", ")}` : "."
      }`
    );
  } else {
    bits.push("No unread community messages in your channels.");
  }
  if (args.detail === true || /\b(what|which|tell|read|last|latest)\b/i.test(String(args.q ?? ""))) {
    const memberships = await db.communityChannelMember.findMany({
      where: { userId: ctx.userId },
      select: { channelId: true, lastReadAt: true, channel: { select: { name: true } } },
    });
    const messages = await db.communityMessage.findMany({
      where: {
        companyId: ctx.companyId,
        authorId: { not: ctx.userId },
        OR: memberships.map((m) => ({
          channelId: m.channelId,
          createdAt: { gt: m.lastReadAt },
        })),
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        body: true,
        createdAt: true,
        author: { select: { name: true } },
        channel: { select: { name: true } },
      },
    });
    if (messages.length === 0)
      return {
        ok: true,
        text: "There are no unread Community messages in your joined groups.",
      };
    return {
      ok: true,
      text: `Unread Community messages:\n${messages
        .map(
          (m) =>
            `#${m.channel?.name ?? "channel"} · ${m.author.name ?? "Someone"}: ${m.body}`
        )
        .join("\n")}`,
    };
  }
  if (unreadNotifs > 0) {
    const titles = notifications
      .map((n) => n.title)
      .filter(Boolean)
      .slice(0, 3);
    bits.push(
      `${unreadNotifs} unread notification${unreadNotifs === 1 ? "" : "s"}${
        titles.length ? `: ${titles.join("; ")}` : "."
      }`
    );
  } else {
    bits.push("No unread notifications.");
  }
  bits.push("Open Community or the bell to read them. I can also DM a coworker or post in a group from this chat.");
  return { ok: true, text: bits.join("\n") };
}

function buildRegularizationArgs(
  ctx: AgentContext,
  args: Record<string, unknown>,
  today: string
) {
  const message = String(args.q ?? "");
  const parsed = parseDateRange(message, today);
  const date = argStr(args, "date") || parsed.from || today;
  const times = parseClockTimes(message);
  const checkIn = argStr(args, "checkIn") || times.checkIn || "";
  const checkOut = argStr(args, "checkOut") || times.checkOut || "";
  const creditHours =
    argNum(args, "creditHours") ?? parseCreditHours(message);
  const reasonType = argStr(args, "reasonType") || parseReasonType(message);
  const reason =
    argStr(args, "reason") ||
    argStr(args, "note") ||
    (message.trim().length >= 10
      ? message.trim().slice(0, 2000)
      : "Requested via EmpHCM assistant for a missed attendance punch.");
  return { date, checkIn, checkOut, creditHours, reasonType, reason };
}

function attendanceCorrectionFollowUp(
  message: string,
  built: ReturnType<typeof buildRegularizationArgs>
): string | null {
  const normalized = normalizeChat(message);
  const needsTime = !built.checkIn && !built.checkOut && built.creditHours == null;
  const hasReasonDetail =
    built.reason.trim().length >= 12 &&
    /\b(why|because|seminar|training|meeting|official|hall|manager|tl|due to|went to|attended|client|workshop|conference|late|system|app|slow|error|glitch)\b/.test(
      normalizeChat(built.reason)
    );
  const hasProofCue = /\b(screenshot|proof|calendar|invite|mail|manager|tl|team lead|photo|attachment|event|agenda)\b/.test(normalized);
  const needsProof =
    /\b(seminar|training|official|meeting|conference|hall|workshop)\b/.test(normalized) && !hasProofCue;

  const prompts: string[] = [];
  if (needsTime) {
    prompts.push("What exact time range should be corrected? Example: 09:00 to 11:00.");
  }
  if (!hasReasonDetail) {
    prompts.push("Why were you away from work during that time?");
  }
  if (needsProof) {
    prompts.push("Do you have proof like a seminar invite, calendar entry, or manager message? Please attach it or tell me what it is.");
  }

  if (prompts.length === 0) return null;
  return prompts.join(" ");
}

export async function previewSubmitRegularization(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const today = await tzToday(ctx);
  const built = buildRegularizationArgs(ctx, args, today);
  const followUp = attendanceCorrectionFollowUp(String(args.q ?? ""), built);
  if (followUp) {
    const day = await db.attendance.findFirst({
      where: { employeeId, date: parseLocalDateKey(built.date) },
      select: { checkIn: true, checkOut: true, status: true },
    });
    let punchLine = "";
    if (day) {
      const inn = day.checkIn
        ? `${String(day.checkIn.getHours()).padStart(2, "0")}:${String(day.checkIn.getMinutes()).padStart(2, "0")}`
        : "—";
      const out = day.checkOut
        ? `${String(day.checkOut.getHours()).padStart(2, "0")}:${String(day.checkOut.getMinutes()).padStart(2, "0")}`
        : "open";
      punchLine = ` ${built.date} is marked ${day.status} (${inn}–${out}).`;
    }
    return {
      ok: false,
      text: `I can submit the attendance correction for HR.${punchLine} ${followUp}`,
    };
  }
  const confirmArgs = {
    q: String(args.q ?? ""),
    date: built.date,
    checkIn: built.checkIn,
    checkOut: built.checkOut,
    creditHours: built.creditHours,
    reasonType: built.reasonType,
    reason: built.reason,
  };
  const hours =
    built.creditHours != null ? ` · credit ${built.creditHours}h` : "";
  const times = [built.checkIn, built.checkOut].filter(Boolean).join("–") || "times from credit hours";
  return {
    ok: true,
    text: "Review this missed-punch request, then Confirm.",
    confirm: {
      tool: "submit_regularization",
      args: confirmArgs,
      preview: `Missed punch for ${built.date}: ${times}${hours}. Reason: ${built.reasonType}. Submit for HR approval?`,
    },
  };
}

export async function executeSubmitRegularization(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const today = await tzToday(ctx);
  const built = buildRegularizationArgs(ctx, args, today);
  const saved = await submitRegularization({
    companyId: ctx.companyId,
    employeeId,
    date: built.date,
    reasonType: built.reasonType,
    reasonText: built.reason,
    requestedCheckIn: built.checkIn || null,
    requestedCheckOut: built.checkOut || null,
    creditHours: built.creditHours,
  });
  if (!saved.ok) return failFrom(saved);
  return {
    ok: true,
    text: `Missed-punch request for ${built.date} is submitted and pending HR approval.`,
  };
}

function buildExpenseArgs(args: Record<string, unknown>, today: string) {
  const message = String(args.q ?? "");
  const parsed = parseDateRange(message, today);
  const amount = argNum(args, "amount") ?? parseAmount(message);
  const title =
    argStr(args, "title") ||
    message
      .replace(/\b(submit|claim|expense|expence|rs\.?|pkr)\b/gi, " ")
      .replace(/\d+(?:\.\d+)?/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) ||
    "Expense claim";
  const category = argStr(args, "category") || parseExpenseCategory(message);
  const expenseDate = argStr(args, "date") || parsed.from || today;
  const description = argStr(args, "note") || argStr(args, "reason") || message.slice(0, 500);
  return { amount, title, category, expenseDate, description };
}

export async function previewSubmitExpense(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const today = await tzToday(ctx);
  const built = buildExpenseArgs(args, today);
  if (built.amount == null) {
    return {
      ok: false,
      text: "How much is the expense? Example: Submit expense 2500 taxi from client visit.",
    };
  }
  const confirmArgs = {
    q: String(args.q ?? ""),
    title: built.title,
    amount: built.amount,
    category: built.category,
    date: built.expenseDate,
    note: built.description,
  };
  return {
    ok: true,
    text: "Review this expense claim, then Confirm.",
    confirm: {
      tool: "submit_expense",
      args: confirmArgs,
      preview: `${built.category} · ${built.title} · PKR ${built.amount} on ${built.expenseDate}. Submit for approval? Receipts stay on the Expenses page.`,
    },
  };
}

export async function executeSubmitExpense(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const today = await tzToday(ctx);
  const built = buildExpenseArgs(args, today);
  if (built.amount == null) {
    return { ok: false, text: "Amount is required." };
  }
  const saved = await submitExpenseClaim({
    companyId: ctx.companyId,
    employeeId,
    title: built.title,
    amount: built.amount,
    category: built.category,
    expenseDate: built.expenseDate,
    description: built.description,
  });
  if (!saved.ok) return failFrom(saved);
  return {
    ok: true,
    text: `Expense "${built.title}" for PKR ${built.amount} is submitted and pending approval.`,
  };
}

function buildTravelArgs(args: Record<string, unknown>, today: string) {
  const message = String(args.q ?? "");
  const parsed = parseDateRange(message, today);
  const destination = argStr(args, "destination") || parseDestination(message);
  const fromDate = argStr(args, "fromDate") || argStr(args, "date") || parsed.from || "";
  const toDate = argStr(args, "toDate") || parsed.to || fromDate;
  const purpose =
    argStr(args, "title") ||
    argStr(args, "reason") ||
    argStr(args, "note") ||
    message.slice(0, 400);
  const estimatedCost = argNum(args, "amount");
  return { destination, fromDate, toDate, purpose, estimatedCost };
}

export async function previewSubmitTravel(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const today = await tzToday(ctx);
  const built = buildTravelArgs(args, today);
  if (!built.destination) {
    return {
      ok: false,
      text: "Where are you travelling? Example: Travel request to Karachi on 20 Sep.",
    };
  }
  if (!built.fromDate) {
    return {
      ok: false,
      text: "Which departure date? Example: Travel to Lahore on 22 Sep.",
    };
  }
  const confirmArgs = {
    q: String(args.q ?? ""),
    destination: built.destination,
    fromDate: built.fromDate,
    toDate: built.toDate,
    note: built.purpose,
    amount: built.estimatedCost,
  };
  const ret =
    built.toDate && built.toDate !== built.fromDate
      ? ` returning ${built.toDate}`
      : "";
  const cost =
    built.estimatedCost != null ? ` · estimate PKR ${built.estimatedCost}` : "";
  return {
    ok: true,
    text: "Review this travel request, then Confirm.",
    confirm: {
      tool: "submit_travel",
      args: confirmArgs,
      preview: `Travel to ${built.destination} departing ${built.fromDate}${ret}${cost}. Submit for approval?`,
    },
  };
}

export async function executeSubmitTravel(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const today = await tzToday(ctx);
  const built = buildTravelArgs(args, today);
  if (!built.destination || !built.fromDate) {
    return { ok: false, text: "Destination and departure date are required." };
  }
  const saved = await submitTravelRequest({
    companyId: ctx.companyId,
    employeeId,
    destination: built.destination,
    departureDate: built.fromDate,
    returnDate: built.toDate && built.toDate !== built.fromDate ? built.toDate : null,
    purpose: built.purpose,
    estimatedCost: built.estimatedCost,
    notes: built.purpose,
  });
  if (!saved.ok) return failFrom(saved);
  return {
    ok: true,
    text: `Travel request to ${built.destination} on ${built.fromDate} is submitted and pending approval.`,
  };
}

function buildTicketArgs(args: Record<string, unknown>) {
  const message = String(args.q ?? "");
  const category = argStr(args, "category") || parseTicketCategory(message);
  const priority = argStr(args, "priority") || parseTicketPriority(message);
  const title =
    argStr(args, "title") ||
    message
      .replace(/\b(raise|submit|open|create)?\s*(a )?(ticket|helpdesk|issue)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) ||
    "Support ticket";
  const description =
    argStr(args, "note") ||
    argStr(args, "reason") ||
    message.trim().slice(0, 2000);
  return { category, priority, title, description };
}

export async function previewSubmitTicket(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const built = buildTicketArgs(args);
  if (built.description.length < 8) {
    return {
      ok: false,
      text: "What should the ticket say? Example: Raise an IT ticket — laptop not connecting to WiFi.",
    };
  }
  const confirmArgs = {
    q: String(args.q ?? ""),
    title: built.title,
    category: built.category,
    priority: built.priority,
    note: built.description,
  };
  return {
    ok: true,
    text: "Review this ticket, then Confirm.",
    confirm: {
      tool: "submit_ticket",
      args: confirmArgs,
      preview: `${built.category} · ${built.priority}: ${built.title}. Submit to helpdesk?`,
    },
  };
}

export async function executeSubmitTicket(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const built = buildTicketArgs(args);
  const saved = await submitTicket({
    companyId: ctx.companyId,
    employeeId,
    category: built.category,
    title: built.title,
    description: built.description,
    priority: built.priority,
  });
  if (!saved.ok) return failFrom(saved);
  return {
    ok: true,
    text: `Ticket "${built.title}" is open and with the helpdesk.`,
  };
}

export async function previewSubmitProfile(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const message = String(args.q ?? "");
  const proposed = parseProfileDraft(args, message);
  const line = profileDiffLine(proposed);
  if (!line) {
    return {
      ok: false,
      text: "Which profile field should change? Example: Update my phone to 03001234567. Document uploads stay on Settings.",
    };
  }
  const confirmArgs = {
    q: message,
    phone: proposed.phone ?? "",
    address: proposed.address ?? "",
    city: proposed.city ?? "",
    country: proposed.country ?? "",
    gender: proposed.gender ?? "",
    note: argStr(args, "note"),
  };
  return {
    ok: true,
    text: "Review this profile change, then Confirm. HR must approve it.",
    confirm: {
      tool: "submit_profile",
      args: confirmArgs,
      preview: `Request profile change: ${line}. Submit for review?`,
    },
  };
}

export async function executeSubmitProfile(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const message = String(args.q ?? "");
  const proposed = parseProfileDraft(args, message);
  const saved = await submitProfileChange({
    companyId: ctx.companyId,
    employeeId,
    role: ctx.role,
    proposed,
    note: argStr(args, "note") || message.slice(0, 500),
  });
  if (!saved.ok) return failFrom(saved);
  return {
    ok: true,
    text: `Profile change request is submitted and pending review. (${profileDiffLine(proposed) || "fields updated"})`,
  };
}

function clockLabel(d: Date | null | undefined, timeZone: string) {
  if (!d) return "—";
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}

export async function previewClockIn(ctx: AgentContext): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const company = await getCompanyForTenant(ctx.companyId);
  const tz = company?.timezone ?? "Asia/Karachi";
  const open = await findOpenAttendance(ctx.companyId, employeeId);
  if (open?.checkIn) {
    return {
      ok: false,
      text: `Already checked in at ${clockLabel(open.checkIn, tz)}. Say Clock out to finish, or Check in again after that.`,
    };
  }
  return {
    ok: true,
    text: "Confirm to clock in now — same as the Attendance Check-in button.",
    confirm: {
      tool: "clock_in",
      args: { q: "Clock in" },
      preview: "Clock in now for today?",
    },
  };
}

export async function executeClockIn(ctx: AgentContext): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const saved = await selfClockIn({
    companyId: ctx.companyId,
    employeeId,
    at: new Date(),
  });
  if (!saved.ok) return failFrom(saved);
  const company = await getCompanyForTenant(ctx.companyId);
  const tz = company?.timezone ?? "Asia/Karachi";
  return {
    ok: true,
    text: `Checked in at ${clockLabel(saved.data.attendance.checkIn, tz)} (${saved.data.attendance.status}).`,
  };
}

export async function previewClockOut(ctx: AgentContext): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const company = await getCompanyForTenant(ctx.companyId);
  const tz = company?.timezone ?? "Asia/Karachi";
  const open = await findOpenAttendance(ctx.companyId, employeeId);
  if (!open?.checkIn) {
    return {
      ok: false,
      text: "You are not checked in. Say Check in first.",
    };
  }
  return {
    ok: true,
    text: "Confirm to clock out now — same as the Attendance Check-out button.",
    confirm: {
      tool: "clock_out",
      args: { q: "Clock out" },
      preview: `Clock out now? Checked in at ${clockLabel(open.checkIn, tz)}.`,
    },
  };
}

export async function executeClockOut(ctx: AgentContext): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) return needMe();
  const saved = await selfClockOut({
    companyId: ctx.companyId,
    employeeId,
    at: new Date(),
  });
  if (!saved.ok) return failFrom(saved);
  const company = await getCompanyForTenant(ctx.companyId);
  const tz = company?.timezone ?? "Asia/Karachi";
  const hours =
    saved.data.attendance.workHours != null
      ? ` Worked ${saved.data.attendance.workHours.toFixed(2)}h.`
      : "";
  return {
    ok: true,
    text: `Checked out at ${clockLabel(saved.data.attendance.checkOut, tz)}.${hours}`,
  };
}
