import { db } from "@/lib/db";
import { companyTenantWhere } from "@/lib/tenant";
import {
  PAYSLIP_REQUEST_REASONS,
  type PayslipRequestReason,
} from "@/lib/payslip-request";
import { enrollInTraining, submitPayslipRequest, requestPerformanceReview } from "@/lib/ess-actions";
import {
  findCommunityPeers,
  postCommunityChannelMessage,
  resolveCommunityChannel,
  sendCommunityDirectMessage,
} from "@/lib/community-send";
import type { AgentContext, ToolOutcome } from "./types";
import { normalizeChat, parsePersonQuery } from "./parse";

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

function failFrom(saved: { message: string }): ToolOutcome {
  return { ok: false, text: saved.message };
}

function parseMessageBody(message: string, args: Record<string, unknown>) {
  const direct = argStr(args, "body") || argStr(args, "note");
  if (direct) return direct.slice(0, 2000);
  const quoted = message.match(/["']([^"']{2,})["']\s*$/);
  if (quoted) return quoted[1].trim().slice(0, 2000);
  const toBody = message.match(/\b(?:to|for)\s+[A-Za-z][A-Za-z\s]{1,50}?\s*[,;-]\s*(.{2,})$/i);
  if (toBody) return toBody[1].trim().slice(0, 2000);
  const colon = message.match(/^[\s\S]+?[:\-–—]\s*([\s\S]{2,})$/);
  if (colon) return colon[1].trim().slice(0, 2000);
  const ke = message.match(
    /\b(?:keho|kaho|keh do|ke do|that|ke)\s+(.{4,})$/i
  );
  if (ke) return ke[1].trim().slice(0, 2000);
  return "";
}

function isGenericMessageRequest(message: string) {
  return /\b(?:i want to|i need to|help me)\s+(?:send|message|dm)\s+(?:someone|a person|somebody)\b/i.test(message);
}

function parsePayslipReason(message: string): PayslipRequestReason {
  const m = normalizeChat(message);
  if (/\b(visa|embassy|travel)\b/.test(m)) return "VISA_EMBASSY";
  if (/\b(tax|government|filing)\b/.test(m)) return "TAX";
  if (/\b(employer|background|new job)\b/.test(m)) return "EMPLOYER_VERIFY";
  if (/\b(bank|loan|financing)\b/.test(m)) return "BANK_LOAN";
  return "OTHER";
}

function parseMonthCount(message: string, args: Record<string, unknown>) {
  const n = argNum(args, "monthCount");
  if (n === 1 || n === 2 || n === 3) return n;
  const hit = message.match(/\b([123])\s*months?\b/i);
  if (hit) return Number(hit[1]);
  if (/\blast month|1 month\b/.test(normalizeChat(message))) return 1;
  return 3;
}

function reasonLabel(value: string) {
  return (
    PAYSLIP_REQUEST_REASONS.find((r) => r.value === value)?.label ?? value
  );
}

export async function previewRequestPayslip(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return { ok: false, text: "No employee profile is linked to your account." };
  }
  const message = String(args.q ?? "");
  const monthCount = parseMonthCount(message, args);
  const reasonType = (argStr(args, "reasonType") ||
    parsePayslipReason(message)) as PayslipRequestReason;
  const reason =
    argStr(args, "reason") ||
    argStr(args, "note") ||
    message.replace(/\b(request|official|payslip|salary slips?|please)\b/gi, " ").trim();
  if (reason.length < 15) {
    return {
      ok: false,
      text: "Why do you need official slips? Example: Request 3 months official payslips for a bank loan application.",
    };
  }
  return {
    ok: true,
    text: "Review this official payslip request, then Confirm. PDF download stays on My Payslips after HR approves.",
    confirm: {
      tool: "request_payslip",
      args: {
        q: message,
        monthCount,
        reasonType,
        reason,
      },
      preview: `Request last ${monthCount} month(s) of official slips (${reasonLabel(reasonType)}). Submit for HR review?`,
    },
  };
}

export async function executeRequestPayslip(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return { ok: false, text: "No employee profile is linked to your account." };
  }
  const message = String(args.q ?? "");
  const monthCount = parseMonthCount(message, args);
  const reasonType = argStr(args, "reasonType") || parsePayslipReason(message);
  const reason = argStr(args, "reason") || argStr(args, "note") || message;
  const saved = await submitPayslipRequest({
    companyId: ctx.companyId,
    employeeId,
    monthCount,
    reasonType,
    reasonText: reason,
  });
  if (!saved.ok) return failFrom(saved);
  return {
    ok: true,
    text: `Official payslip request for the last ${monthCount} month(s) is submitted and pending HR review. Download stays on My Payslips after approval.`,
  };
}

async function myEmployeeId(ctx: AgentContext) {
  const me = await db.employee.findFirst({
    where: { userId: ctx.userId, user: { companyId: ctx.companyId } },
    select: { id: true },
  });
  return me?.id ?? null;
}

async function openCourses(companyId: string) {
  return db.trainingCourse.findMany({
    where: {
      ...companyTenantWhere(companyId),
      status: { in: ["UPCOMING", "ONGOING"] },
    },
    orderBy: { startDate: "desc" },
    take: 12,
    select: {
      id: true,
      title: true,
      category: true,
      status: true,
      maxCapacity: true,
      _count: { select: { enrollments: true } },
    },
  });
}

export async function previewEnrollTraining(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return { ok: false, text: "No employee profile is linked to your account." };
  }
  const message = String(args.q ?? "");
  const hint =
    argStr(args, "title") ||
    argStr(args, "course") ||
    message
      .replace(/\b(enroll|enrol|join|me|in|the|a|training|course)\b/gi, " ")
      .replace(/\b(test|chatbot|please|for)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
  const courses = await openCourses(ctx.companyId);
  if (courses.length === 0) {
    return { ok: true, text: "No open training courses to join right now." };
  }
  const lower = hint.toLowerCase();
  const matches = hint
    ? courses.filter((c) => c.title.toLowerCase().includes(lower))
    : [];
  if (!hint || matches.length === 0) {
    const lines = courses
      .slice(0, 8)
      .map(
        (c) =>
          `${c.title} (${c.status}${c.maxCapacity != null ? `, ${c._count.enrollments}/${c.maxCapacity}` : ""})`
      );
    return {
      ok: true,
      text: `${args.available === true ? "Available courses:" : "Which course? Reply with the title."}\n${lines.join("\n")}`,
    };
  }
  if (matches.length > 1) {
    return {
      ok: true,
      text: `More than one course matched. Pick one:\n${matches.map((c) => c.title).join("\n")}`,
    };
  }
  const course = matches[0];
  return {
    ok: true,
    text: "Review this enrollment, then Confirm.",
    confirm: {
      tool: "enroll_training",
      args: { q: message, title: course.title, courseId: course.id },
      preview: `Enroll in "${course.title}" (${course.status})?`,
    },
  };
}

export async function executeEnrollTraining(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return { ok: false, text: "No employee profile is linked to your account." };
  }
  let courseId = argStr(args, "courseId");
  if (!courseId) {
    const hint = argStr(args, "title") || String(args.q ?? "");
    const courses = await openCourses(ctx.companyId);
    const match = courses.find((c) =>
      c.title.toLowerCase().includes(hint.toLowerCase())
    );
    courseId = match?.id ?? "";
  }
  if (!courseId) {
    return { ok: false, text: "Which course should I enroll you in?" };
  }
  const saved = await enrollInTraining({
    companyId: ctx.companyId,
    employeeId,
    courseId,
  });
  if (!saved.ok) return failFrom(saved);
  return { ok: true, text: `You are enrolled in "${saved.data.title}".` };
}

export async function previewCommunityDm(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const message = String(args.q ?? "");
  const explicit = message.match(/\b(?:message|msg|dm)\s+(?:to\s+)?(.+?)(?:\s*[,;:-]\s*|\s+said\s+|\s+saying\s+).+$/i);
  const beforeColon = explicit?.[1] ?? message.split(/[:\-–—]/)[0] ?? message;
  const ko = message.match(/([A-Za-z][A-Za-z\s]{1,40}?)\s+ko\b/i);
  const name =
    (isGenericMessageRequest(message) ? "" : argStr(args, "name")) ||
    (ko?.[1] ? parsePersonQuery(ko[1]) : "") ||
    (explicit ? parsePersonQuery(explicit[1]) : parsePersonQuery(beforeColon));
  const body = parseMessageBody(message, args);
  if (!name) {
    return {
      ok: false,
      text: "Who should get the message? Example: Message Ahmed Khan: please share today's file.",
    };
  }
  const peers = await findCommunityPeers({
    companyId: ctx.companyId,
    actorUserId: ctx.userId,
    q: name,
  });
  if (peers.length === 0) {
    return { ok: false, text: `No one named "${name}" in your company community.` };
  }
  if (peers.length > 1) {
    return {
      ok: true,
      text: `More than one person matched. Reply with the full name:\n${peers
        .map((p) => `${p.name}${p.department ? ` · ${p.department}` : ""}`)
        .join("\n")}`,
    };
  }
  if (body.length < 2) {
    return {
      ok: false,
      text: `What should I send to ${peers[0].name}? Example: Message ${peers[0].name}: please call me.`,
    };
  }
  return {
    ok: true,
    text: "Review this community DM, then Confirm.",
    confirm: {
      tool: "community_dm",
      args: {
        q: message,
        name: peers[0].name,
        peerUserId: peers[0].userId,
        body,
      },
      preview: `Send to ${peers[0].name}: "${body.slice(0, 180)}"`,
    },
  };
}

export async function executeCommunityDm(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  let peerUserId = argStr(args, "peerUserId");
  const name = argStr(args, "name") || parsePersonQuery(String(args.q ?? ""));
  const body = parseMessageBody(String(args.q ?? ""), args);
  if (!peerUserId && name) {
    const peers = await findCommunityPeers({
      companyId: ctx.companyId,
      actorUserId: ctx.userId,
      q: name,
    });
    if (peers.length === 1) peerUserId = peers[0].userId;
  }
  if (!peerUserId) {
    return { ok: false, text: "Could not match that person. Use the full name." };
  }
  const saved = await sendCommunityDirectMessage({
    companyId: ctx.companyId,
    userId: ctx.userId,
    peerUserId,
    body,
  });
  if (!saved.ok) return failFrom(saved);
  return { ok: true, text: `Message sent to ${saved.data.peerName} in Community.` };
}

export async function previewCommunityPost(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const message = String(args.q ?? "");
  const body = parseMessageBody(message, args);
  const hint =
    argStr(args, "channel") ||
    (message.match(/#([A-Za-z0-9_-]+)/)?.[1] ?? "") ||
    (normalizeChat(message).includes("general") ? "general" : "");
  if (body.length < 2) {
    return {
      ok: false,
      text: "What should I post in the community group? Example: Post in general: please submit timesheets today.",
    };
  }
  const channel = await resolveCommunityChannel({
    companyId: ctx.companyId,
    userId: ctx.userId,
    hint,
  });
  if (!channel) {
    return { ok: false, text: "No community channel matched. Try #general." };
  }
  return {
    ok: true,
    text: "Review this group message, then Confirm.",
    confirm: {
      tool: "community_post",
      args: {
        q: message,
        channel: channel.name,
        channelId: channel.id,
        body,
      },
      preview: `Post in #${channel.name}: "${body.slice(0, 180)}"`,
    },
  };
}

export async function executeCommunityPost(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const message = String(args.q ?? "");
  const body = parseMessageBody(message, args);
  let channelId = argStr(args, "channelId");
  if (!channelId) {
    const channel = await resolveCommunityChannel({
      companyId: ctx.companyId,
      userId: ctx.userId,
      hint: argStr(args, "channel"),
    });
    channelId = channel?.id ?? "";
  }
  if (!channelId) {
    return { ok: false, text: "No community channel matched." };
  }
  const saved = await postCommunityChannelMessage({
    companyId: ctx.companyId,
    userId: ctx.userId,
    channelId,
    body,
  });
  if (!saved.ok) return failFrom(saved);
  return { ok: true, text: `Posted in #${saved.data.channelName}.` };
}

export async function previewRequestReview(
  ctx: AgentContext
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return { ok: false, text: "No employee profile is linked to your account." };
  }
  return {
    ok: true,
    text: "Review this performance-review request, then Confirm. HR will be notified.",
    confirm: {
      tool: "request_review",
      args: {},
      preview: "Ask HR to share or schedule your performance review?",
    },
  };
}

export async function executeRequestReview(
  ctx: AgentContext
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return { ok: false, text: "No employee profile is linked to your account." };
  }
  const saved = await requestPerformanceReview({
    companyId: ctx.companyId,
    employeeId,
  });
  if (!saved.ok) return failFrom(saved);
  return {
    ok: true,
    text: "Performance review request sent to HR. They will share or schedule it from Performance.",
  };
}
