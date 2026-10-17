import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { db } from "@/lib/db";
import type { ChatTurn } from "./intent";
import {
  employeeTenantWhere,
  getCompanyForTenant,
  viaEmployee,
} from "@/lib/tenant";
import {
  getLeaveBalance,
  getLeaveBalancesForTypes,
  hasApprovedLeaveOnDate,
  hasOverlappingLeave,
  leaveChargeableDays,
} from "@/lib/hr-rules";
import { computeLiveEarnings } from "@/lib/payroll-engine/live-estimate";
import { formatCurrency } from "@/lib/utils";
import { parseLocalDateKey, toLocalDateKey } from "@/lib/dates";
import { loadCompanyAttendanceDay } from "@/lib/attendance-day-summary";
import { hasAnyRole, APPROVER_ROLES } from "@/lib/rbac";
import type { AgentContext, ToolOutcome } from "./types";
import { TOOLS_BY_GRAPH, WRITE_TOOLS } from "./types";
import { companyTodayKey, normalizeChat, parseDateRange, parsePersonQuery, periodFromMessage } from "./parse";
import {
  executeDecideExpense,
  executeDecideLeave,
  executeDecideRegularization,
  executeDecideTravel,
  nameWhere,
  pendingInbox,
  previewDecideExpense,
  previewDecideLeave,
  previewDecideRegularization,
  previewDecideTravel,
} from "./hr-approvals";
import {
  executeDecidePayslip,
  executeDecideProfile,
  executeDecideTicket,
  leaveBalanceOf,
  pendingTickets,
  previewDecidePayslip,
  previewDecideProfile,
  previewDecideTicket,
} from "./hr-requests";
import {
  executeAssignTask,
  givenTasks,
  previewAssignTask,
} from "./hr-tasks";
import {
  employeePay,
  executeMarkPaid,
  executeRunPayroll,
  overtimePending,
  payrollStatus,
  previewMarkPaid,
  previewRunPayroll,
} from "./hr-payroll";
import {
  executeIssueLetter,
  executeSendAlert,
  onboardingStatus,
  previewIssueLetter,
  previewSendAlert,
  recruitmentStatus,
  reportsSnapshot,
} from "./hr-wave4";
import {
  attendanceHistory,
  executeCreateEmployee,
  executeEditEmployee,
  executeResetPassword,
  executeSetEmployeeStatus,
  previewCreateEmployee,
  previewEditEmployee,
  previewResetPassword,
  previewSetEmployeeStatus,
} from "./hr-people";
import {
  executeMoveApplicant,
  executeStartReview,
  executeStartSeparation,
  manpowerStatus,
  previewMoveApplicant,
  previewStartReview,
  previewStartSeparation,
  trainingStatus,
} from "./hr-talent";
import {
  biometricStatus,
  executeAddDepartment,
  executeAddHoliday,
  executeAddLeaveType,
  executeBulkMarkAttendance,
  maybeBulkFromSingleMark,
  previewAddDepartment,
  previewAddHoliday,
  previewAddLeaveType,
  previewBulkMarkAttendance,
} from "./hr-wave7";
import {
  executeSubmitExpense,
  executeSubmitProfile,
  executeSubmitRegularization,
  executeSubmitTicket,
  executeSubmitTravel,
  myInbox,
  myRequests,
  myReviews,
  myTasks,
  myTraining,
  previewClockIn,
  previewClockOut,
  previewSubmitExpense,
  previewSubmitProfile,
  previewSubmitRegularization,
  previewSubmitTicket,
  previewSubmitTravel,
  executeSubmitTask,
  previewSubmitTask,
  executeClockIn,
  executeClockOut,
} from "./ess-employee";
import {
  executeCommunityDm,
  executeCommunityPost,
  executeEnrollTraining,
  executeRequestPayslip,
  executeRequestReview,
  previewCommunityDm,
  previewCommunityPost,
  previewEnrollTraining,
  previewRequestPayslip,
  previewRequestReview,
} from "./ess-more";

const empty = z.object({
  q: z.string().optional(),
});

async function myEmployeeId(ctx: AgentContext) {
  const me = await db.employee.findFirst({
    where: { userId: ctx.userId, user: { companyId: ctx.companyId } },
    select: { id: true },
  });
  return me?.id ?? null;
}

async function tzFor(ctx: AgentContext) {
  const company = await getCompanyForTenant(ctx.companyId);
  return company?.timezone ?? "Asia/Karachi";
}

function personLine(p: { firstName: string; lastName: string; empCode: string }) {
  return `${p.firstName} ${p.lastName} (${p.empCode})`;
}

export async function runAgentTool(
  ctx: AgentContext,
  name: string,
  args: Record<string, unknown>,
  executeWrite: boolean
): Promise<ToolOutcome> {
  if (!TOOLS_BY_GRAPH[ctx.graphKind].includes(name)) {
    return { ok: false, text: "That action is not available for your role." };
  }
  if (WRITE_TOOLS.has(name) && !executeWrite) {
    const preview = await previewWrite(ctx, name, args);
    return preview;
  }

  switch (name) {
    case "my_today":
      return myToday(ctx);
    case "leave_balance":
      return leaveBalance(ctx);
    case "apply_leave":
      return applyLeave(ctx, args);
    case "my_pay":
      return myPay(ctx, args);
    case "my_tasks":
      return myTasks(ctx, args);
    case "submit_task":
      return executeSubmitTask(ctx, args);
    case "my_training":
      return myTraining(ctx);
    case "my_reviews":
      return myReviews(ctx, args);
    case "my_requests":
      return myRequests(ctx, args);
    case "my_inbox":
      return myInbox(ctx, args);
    case "submit_regularization":
      return executeSubmitRegularization(ctx, args);
    case "submit_expense":
      return executeSubmitExpense(ctx, args);
    case "submit_travel":
      return executeSubmitTravel(ctx, args);
    case "submit_ticket":
      return executeSubmitTicket(ctx, args);
    case "submit_profile":
      return executeSubmitProfile(ctx, args);
    case "clock_in":
      return executeClockIn(ctx);
    case "clock_out":
      return executeClockOut(ctx);
    case "request_payslip":
      return executeRequestPayslip(ctx, args);
    case "enroll_training":
      return executeEnrollTraining(ctx, args);
    case "community_dm":
      return executeCommunityDm(ctx, args);
    case "community_post":
      return executeCommunityPost(ctx, args);
    case "request_review":
      return executeRequestReview(ctx);
    case "find_employee":
      return findEmployee(ctx, args);
    case "mark_attendance":
      return markAttendance(ctx, args);
    case "pending_leave":
      return pendingLeave(ctx);
    case "absent_today":
    case "team_attendance":
      return teamAttendance(ctx, args);
    case "who_on_leave":
      return whoOnLeave(ctx, args);
    case "leave_approved_count":
      return leaveApprovedCount(ctx, args);
    case "pending_inbox":
      return pendingInbox(ctx);
    case "decide_leave":
      return executeDecideLeave(ctx, args);
    case "decide_regularization":
      return executeDecideRegularization(ctx, args);
    case "decide_expense":
      return executeDecideExpense(ctx, args);
    case "decide_travel":
      return executeDecideTravel(ctx, args);
    case "pending_tickets":
      return pendingTickets(ctx);
    case "decide_ticket":
      return executeDecideTicket(ctx, args);
    case "decide_payslip":
      return executeDecidePayslip(ctx, args);
    case "decide_profile":
      return executeDecideProfile(ctx, args);
    case "leave_balance_of":
      return leaveBalanceOf(ctx, args);
    case "assign_task":
      return executeAssignTask(ctx, args);
    case "given_tasks":
      return givenTasks(ctx, args);
    case "payroll_status":
      return payrollStatus(ctx, args);
    case "employee_pay":
      return employeePay(ctx, args);
    case "overtime_pending":
      return overtimePending(ctx, args);
    case "run_payroll":
      return executeRunPayroll(ctx, args);
    case "mark_paid":
      return executeMarkPaid(ctx, args);
    case "issue_letter":
      return executeIssueLetter(ctx, args);
    case "send_alert":
      return executeSendAlert(ctx, args);
    case "reports_snapshot":
      return reportsSnapshot(ctx);
    case "onboarding_status":
      return onboardingStatus(ctx, args);
    case "recruitment_status":
      return recruitmentStatus(ctx, args);
    case "create_employee":
      return executeCreateEmployee(ctx, args);
    case "edit_employee":
      return executeEditEmployee(ctx, args);
    case "set_employee_status":
      return executeSetEmployeeStatus(ctx, args);
    case "reset_password":
      return executeResetPassword(ctx, args);
    case "attendance_history":
      return attendanceHistory(ctx, args);
    case "manpower_status":
      return manpowerStatus(ctx, args);
    case "move_applicant":
      return executeMoveApplicant(ctx, args);
    case "start_review":
      return executeStartReview(ctx, args);
    case "training_status":
      return trainingStatus(ctx, args);
    case "start_separation":
      return executeStartSeparation(ctx, args);
    case "bulk_mark_attendance":
      return executeBulkMarkAttendance(ctx, args);
    case "biometric_status":
      return biometricStatus(ctx, args);
    case "add_holiday":
      return executeAddHoliday(ctx, args);
    case "add_department":
      return executeAddDepartment(ctx, args);
    case "add_leave_type":
      return executeAddLeaveType(ctx, args);
    default:
      return { ok: false, text: "I don't have that tool yet." };
  }
}

async function previewWrite(
  ctx: AgentContext,
  name: string,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (name === "apply_leave") {
    const built = await buildLeavePreview(ctx, args);
    if (!built.ok || !built.confirm) return built;
    return built;
  }
  if (name === "submit_regularization") return previewSubmitRegularization(ctx, args);
  if (name === "submit_expense") return previewSubmitExpense(ctx, args);
  if (name === "submit_travel") return previewSubmitTravel(ctx, args);
  if (name === "submit_ticket") return previewSubmitTicket(ctx, args);
  if (name === "submit_profile") return previewSubmitProfile(ctx, args);
  if (name === "clock_in") return previewClockIn(ctx);
  if (name === "clock_out") return previewClockOut(ctx);
  if (name === "request_payslip") return previewRequestPayslip(ctx, args);
  if (name === "enroll_training") return previewEnrollTraining(ctx, args);
  if (name === "community_dm") return previewCommunityDm(ctx, args);
  if (name === "community_post") return previewCommunityPost(ctx, args);
  if (name === "request_review") return previewRequestReview(ctx);
  if (name === "submit_task") return previewSubmitTask(ctx, args);
  if (name === "mark_attendance") {
    return buildMarkPreview(ctx, args);
  }
  if (name === "decide_leave") return previewDecideLeave(ctx, args);
  if (name === "decide_regularization") {
    return previewDecideRegularization(ctx, args);
  }
  if (name === "decide_expense") return previewDecideExpense(ctx, args);
  if (name === "decide_travel") return previewDecideTravel(ctx, args);
  if (name === "decide_ticket") return previewDecideTicket(ctx, args);
  if (name === "decide_payslip") return previewDecidePayslip(ctx, args);
  if (name === "decide_profile") return previewDecideProfile(ctx, args);
  if (name === "assign_task") return previewAssignTask(ctx, args);
  if (name === "run_payroll") return previewRunPayroll(ctx, args);
  if (name === "mark_paid") return previewMarkPaid(ctx, args);
  if (name === "issue_letter") return previewIssueLetter(ctx, args);
  if (name === "send_alert") return previewSendAlert(ctx, args);
  if (name === "create_employee") return previewCreateEmployee(ctx, args);
  if (name === "edit_employee") return previewEditEmployee(ctx, args);
  if (name === "set_employee_status") return previewSetEmployeeStatus(ctx, args);
  if (name === "reset_password") return previewResetPassword(ctx, args);
  if (name === "move_applicant") return previewMoveApplicant(ctx, args);
  if (name === "start_review") return previewStartReview(ctx, args);
  if (name === "start_separation") return previewStartSeparation(ctx, args);
  if (name === "bulk_mark_attendance") return previewBulkMarkAttendance(ctx, args);
  if (name === "add_holiday") return previewAddHoliday(ctx, args);
  if (name === "add_department") return previewAddDepartment(ctx, args);
  if (name === "add_leave_type") return previewAddLeaveType(ctx, args);
  return { ok: false, text: "Nothing to confirm." };
}

async function myToday(ctx: AgentContext): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return {
      ok: false,
      text: "No employee profile is linked to your account. Contact HR.",
    };
  }
  const tz = await tzFor(ctx);
  const today = companyTodayKey(tz);
  const day = parseLocalDateKey(today);
  const [row, open] = await Promise.all([
    db.attendance.findFirst({
      where: { employeeId, date: day },
      select: { status: true, checkIn: true, checkOut: true },
    }),
    db.attendancePresenceSegment.findFirst({
      where: { employeeId, companyId: ctx.companyId, status: "OPEN" },
      select: { id: true },
    }),
  ]);
  if (!row) {
    return {
      ok: true,
      text: `No attendance marked for today (${today}). Say Check in to clock in from this chat.`,
    };
  }
  const inAt = row.checkIn
    ? row.checkIn.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: tz,
      })
    : "—";
  const outAt = row.checkOut
    ? row.checkOut.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: tz,
      })
    : open
      ? "still in"
      : "—";
  return {
    ok: true,
    text: `Today (${today}): ${row.status}. Check-in ${inAt}, check-out ${outAt}.`,
  };
}

async function leaveBalance(ctx: AgentContext): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return { ok: false, text: "No employee profile is linked to your account." };
  }
  const types = await db.leaveType.findMany({
    where: { companyId: ctx.companyId },
    select: { id: true, name: true, allowedDays: true, isPaid: true },
    orderBy: { name: "asc" },
    take: 12,
  });
  if (types.length === 0) {
    return { ok: true, text: "No leave types are configured yet. Ask HR." };
  }
  const year = new Date().getFullYear();
  const map = await getLeaveBalancesForTypes({
    employeeId,
    leaveTypes: types,
    year,
  });
  const lines = types.map((t) => {
    const bal = map.get(t.id);
    return `${t.name}: ${bal?.remaining ?? 0} remaining (${bal?.usedPending ?? 0} pending)`;
  });
  return { ok: true, text: `Leave balance ${year}: ${lines.join("; ")}.` };
}

function extractLeaveReason(message: string, leaveTypeNames: string[] = []): string {
  const leaveTypePattern = leaveTypeNames
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const clean = message
    .replace(/\b(i\s+want|i\s+would\s+like|please|apply|request|for|of|on|leave|leave\s+for|apply\s+for|submit)\b/gi, " ")
    .replace(leaveTypePattern ? new RegExp(`\\b(?:${leaveTypePattern})\\b`, "gi") : /$^/, " ")
    .replace(/\b(?:annual|sick|casual|earned|unpaid)\s+leave\b/gi, " ")
    .replace(/\b(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\b/gi, " ")
    .replace(/\b\d{1,2}\b/g, " ")
    .replace(/(?:,|;|\.|:|\-|–|—|to|and|&)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (
    !clean ||
    clean.length < 4 ||
    /^(a|an|the|yes|ok|okay|select|selected|type|leave|reason|date|dates|day|days)+$/i.test(clean)
  ) {
    return "";
  }
  return clean;
}

function recentUserHistoryText(history: ChatTurn[], currentMessage: string) {
  return [
    ...history.filter((turn) => turn.role === "user"),
    { role: "user" as const, content: currentMessage },
  ]
    .slice(-12)
    .map((turn) => turn.content)
    .join(" ")
    .trim();
}

function findLeaveReasonInHistory(
  history: ChatTurn[],
  currentMessage: string,
  leaveTypeNames: string[]
) {
  const userMessages = [
    ...history.filter((turn) => turn.role === "user").map((turn) => turn.content),
    currentMessage,
  ];
  for (const userMessage of userMessages.reverse()) {
    const reason = extractLeaveReason(userMessage, leaveTypeNames);
    if (reason) return reason;
  }
  return "";
}

async function buildLeavePreview(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return { ok: false, text: "No employee profile is linked to your account." };
  }
  const tz = await tzFor(ctx);
  const today = companyTodayKey(tz);
  const message = String(args.q ?? args.message ?? "");
  const history = Array.isArray(args.history)
    ? (args.history as ChatTurn[])
    : [];
  const combinedMessage = recentUserHistoryText(history, message);
  const parsed = parseDateRange(combinedMessage, today);
  const fromKey = String(args.fromDate ?? parsed.from ?? "");
  const toKey = String(args.toDate ?? parsed.to ?? fromKey);
  if (!fromKey || !toKey) {
    return {
      ok: false,
      text: "Tell me the leave dates (for example: 15–16 Sep, or 2026-09-15 to 2026-09-16).",
    };
  }

  const types = await db.leaveType.findMany({
    where: { companyId: ctx.companyId },
    select: { id: true, name: true },
    take: 20,
  });
  const hint = String(args.leaveType ?? args.type ?? combinedMessage).toLowerCase();
  const match =
    types.find((t) => hint.includes(t.name.toLowerCase())) ||
    types.find((t) =>
      ["annual", "casual", "sick", "earned"].some(
        (k) => hint.includes(k) && t.name.toLowerCase().includes(k)
      )
    ) ||
    types.find((t) => t.name.toLowerCase().includes("annual")) ||
    (types.length === 1 ? types[0] : null);
  if (!match) {
    return { ok: false, text: "No leave types found. Ask HR to add them." };
  }

  const hasExplicitLeaveType = types.some((type) =>
    hint.includes(type.name.toLowerCase())
  );
  if (types.length > 1 && !hasExplicitLeaveType) {
    const choices = types.map((type) => type.name).join(", ");
    return {
      ok: false,
      text: `Which leave type should I use: ${choices}? Please choose one before I prepare the request.`,
    };
  }

  const from = parseLocalDateKey(fromKey);
  const to = parseLocalDateKey(toKey);
  const totalDays = await leaveChargeableDays(from, to, ctx.companyId);
  if (totalDays < 1) {
    return { ok: false, text: "Those dates have no chargeable leave days." };
  }
  if (await hasOverlappingLeave({ employeeId, fromDate: from, toDate: to })) {
    return { ok: false, text: "You already have a leave request on those dates." };
  }
  const bal = await getLeaveBalance({
    employeeId,
    leaveTypeId: match.id,
    year: from.getFullYear(),
  });
  if (bal.isPaid && totalDays > bal.remaining) {
    return {
      ok: false,
      text: `Not enough ${match.name} balance. Remaining: ${bal.remaining} day(s).`,
    };
  }
  const leaveTypeNames = types.map((type) => type.name);
  const explicitReason = extractLeaveReason(String(args.reason ?? ""), leaveTypeNames);
  const extractedReason = findLeaveReasonInHistory(history, message, leaveTypeNames);
  const reason = explicitReason || extractedReason;

  if (!reason) {
    return {
      ok: false,
      text: "Why do you need this leave? Please tell me the reason, and I’ll submit it after you confirm the dates.",
    };
  }

  const preview = `Apply ${match.name} from ${fromKey} to ${toKey} (${totalDays} day${totalDays === 1 ? "" : "s"}). Remaining after: ${Math.max(0, bal.remaining - totalDays)}.`;
  return {
    ok: true,
    text: preview + " Confirm to submit.",
    confirm: {
      tool: "apply_leave",
      args: {
        leaveTypeId: match.id,
        fromDate: fromKey,
        toDate: toKey,
        reason,
      },
      preview,
    },
  };
}

async function applyLeave(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return { ok: false, text: "No employee profile is linked to your account." };
  }
  const leaveTypeId = String(args.leaveTypeId ?? "");
  const fromKey = String(args.fromDate ?? "");
  const toKey = String(args.toDate ?? "");
  const reason = String(args.reason ?? "Requested via EmpHCM assistant").slice(
    0,
    2000
  );
  if (!leaveTypeId || !fromKey || !toKey) {
    return { ok: false, text: "Leave details are incomplete." };
  }
  const typeOk = await db.leaveType.findFirst({
    where: { id: leaveTypeId, companyId: ctx.companyId },
    select: { id: true, name: true },
  });
  if (!typeOk) return { ok: false, text: "Leave type not found." };

  const from = parseLocalDateKey(fromKey);
  const to = parseLocalDateKey(toKey);
  const totalDays = await leaveChargeableDays(from, to, ctx.companyId);
  if (totalDays < 1) {
    return { ok: false, text: "Those dates have no chargeable leave days." };
  }
  if (await hasOverlappingLeave({ employeeId, fromDate: from, toDate: to })) {
    return { ok: false, text: "You already have a leave request on those dates." };
  }
  const bal = await getLeaveBalance({
    employeeId,
    leaveTypeId,
    year: from.getFullYear(),
  });
  if (bal.isPaid && totalDays > bal.remaining) {
    return {
      ok: false,
      text: `Not enough balance. Remaining: ${bal.remaining} day(s).`,
    };
  }

  await db.leaveRequest.create({
    data: {
      employeeId,
      companyId: ctx.companyId,
      leaveTypeId,
      fromDate: from,
      toDate: to,
      totalDays,
      reason,
      status: "PENDING",
    },
  });
  const { revalidateModule } = await import("@/lib/revalidate");
  revalidateModule("leave", ["/dashboard"]);
  return {
    ok: true,
    text: `${typeOk.name} from ${fromKey} to ${toKey} is submitted and pending HR approval.`,
  };
}

async function myPay(
  ctx: AgentContext,
  args: Record<string, unknown> = {}
): Promise<ToolOutcome> {
  const employeeId = await myEmployeeId(ctx);
  if (!employeeId) {
    return { ok: false, text: "No employee profile is linked to your account." };
  }
  const [earnings, slips] = await Promise.all([
    computeLiveEarnings(employeeId, ctx.companyId),
    db.payrollRecord.findMany({
      where: {
        employeeId,
        status: { in: ["PROCESSED", "PAID"] },
        employee: { user: { companyId: ctx.companyId } },
      },
      orderBy: [{ year: "desc" }, { month: "desc" }],
      take: 3,
      select: {
        id: true,
        month: true,
        year: true,
        basicSalary: true,
        allowances: true,
        overtime: true,
        deductions: true,
        tax: true,
        netPay: true,
        status: true,
      },
    }),
  ]);
  const parts: string[] = [];
  const question = String(args.q ?? "");
  const lowerQuestion = question.toLowerCase();
  const asksTax = /\b(tax|income tax)\b/.test(lowerQuestion);
  const asksDeductions = /\b(deductions?|cut|cuts|minus)\b/.test(lowerQuestion);
  const asksAllowances = /\b(allowances?|benefits?|perks?)\b/.test(lowerQuestion);
  const asksGross = /\bgross(?: pay| salary)?\b/.test(lowerQuestion);
  const asksFinalNet = /\b(final net|net pay|take[- ]?home|after deductions?|total earning|total salary)\b/.test(lowerQuestion);
  const asksBaseMonthlySalary =
    /\b(monthly salary|basic salary|salary per month|per month salary)\b/i.test(question) &&
    !/\b(total|net|take[- ]?home|payslip|slip)\b/i.test(question);
  const asksPayslip = /\b(payslips?|salary slips?)\b/i.test(question);
  const asksMonthlyTotal = /\b(total|monthly|month)\b.*\b(salary|pay|earning|income)\b|\b(salary|pay|earning|income)\b.*\b(total|monthly|month)\b/i.test(
    question
  );
  const asksBreakdown = asksTax || asksDeductions || asksAllowances || asksGross || asksFinalNet;
  const currentSlip = slips.find(
    (slip) => slip.month === earnings?.month && slip.year === earnings?.year
  );
  if (earnings) {
    const asksToday = /\b(today|aaj|daily|per day)\b/i.test(question);
    if (asksToday) {
      const daily = earnings.todayBasicEarned + earnings.todayOtEarned;
      parts.push(
        `Today estimated earning ${formatCurrency(daily, earnings.currency)}. Monthly estimated net is ${formatCurrency(earnings.estimatedNet, earnings.currency)}.`
      );
    } else if (asksPayslip) {
      if (slips.length) {
        const latest = slips[0];
        parts.push(
          `Latest payslip ${latest.month}/${latest.year}: ${formatCurrency(latest.netPay)} (${latest.status}).`
        );
      } else {
        parts.push("No processed payslip yet.");
      }
    } else if (asksBreakdown) {
      const gross = currentSlip?.basicSalary ?? earnings.estimatedGross;
      const allowances = currentSlip?.allowances ?? earnings.mtdAllowances;
      const deductions = currentSlip?.deductions ?? earnings.mtdDeductions;
      const tax = currentSlip?.tax ?? earnings.estimatedTax;
      const net = currentSlip?.netPay ?? earnings.finalNetPay ?? earnings.estimatedNet;
      const lines: string[] = [];
      if (asksGross) {
        lines.push(`Gross pay: ${formatCurrency(gross, earnings.currency)}.`);
      }
      if (asksBaseMonthlySalary) {
        lines.push(`Monthly/basic salary: ${formatCurrency(currentSlip?.basicSalary ?? earnings.monthlySalary, earnings.currency)}.`);
      }
      if (asksAllowances) lines.push(`Allowances: ${formatCurrency(allowances, earnings.currency)}.`);
      if (asksDeductions) lines.push(`Deductions: ${formatCurrency(deductions, earnings.currency)}.`);
      if (asksTax) lines.push(`Tax: ${formatCurrency(tax, earnings.currency)}.`);
      if (asksFinalNet) lines.push(`Final net pay: ${formatCurrency(net, earnings.currency)} (${currentSlip?.status ?? (earnings.payrollProcessed ? "PROCESSED" : "ESTIMATED")}).`);
      parts.push(`${earnings.periodLabel}: ${lines.join(" ")}`);
    } else if (asksBaseMonthlySalary) {
      parts.push(
        `Monthly salary: ${formatCurrency(earnings.monthlySalary, earnings.currency)} gross/basic salary.`
      );
    } else if (asksMonthlyTotal && earnings.finalNetPay != null) {
      parts.push(
        `Total salary for ${earnings.periodLabel}: ${formatCurrency(earnings.finalNetPay, earnings.currency)} net (${earnings.payrollProcessed ? "PROCESSED" : "ESTIMATED"}).`
      );
    } else if (asksMonthlyTotal) {
      parts.push(
        `Total salary for ${earnings.periodLabel}: ${formatCurrency(earnings.estimatedNet, earnings.currency)} estimated net. The final payslip is not processed yet.`
      );
    } else {
      parts.push(
        `Monthly basic salary: ${formatCurrency(earnings.monthlySalary, earnings.currency)} gross. ${earnings.periodLabel} net pay: ${formatCurrency(earnings.finalNetPay ?? earnings.estimatedNet, earnings.currency)} (${earnings.payrollProcessed ? "PROCESSED" : "ESTIMATED"}).`
      );
    }
  } else {
    parts.push("Live earnings are not ready yet. Ask HR to open Payroll settings.");
  }
  return { ok: true, text: parts.join(" ") };
}

async function findEmployee(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  const q = String(args.q ?? args.name ?? "").trim() || "";
  if (q.length < 2) {
    return { ok: false, text: "Give me a name or employee code to search." };
  }
  const people = await db.employee.findMany({
    where: {
      ...employeeTenantWhere(ctx.companyId),
      status: { notIn: ["TERMINATED"] },
      ...nameWhere(q),
    },
    select: {
      id: true,
      empCode: true,
      firstName: true,
      lastName: true,
      status: true,
      department: { select: { name: true } },
    },
    take: 6,
  });
  if (people.length === 0) {
    return { ok: true, text: `No employee matched “${q}”.` };
  }
  const lines = people.map(
    (p) =>
      `${p.firstName} ${p.lastName} (${p.empCode}) · ${p.department?.name ?? "—"} · ${p.status}`
  );
  return { ok: true, text: lines.join("\n") };
}

async function buildMarkPreview(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, APPROVER_ROLES)) {
    return { ok: false, text: "You cannot mark attendance for others." };
  }
  const bulk = await maybeBulkFromSingleMark(ctx, args);
  if (bulk) return bulk;
  const tz = await tzFor(ctx);
  const today = companyTodayKey(tz);
  const message = String(args.q ?? "");
  const parsed = parseDateRange(message, today);
  const dateKey = String(args.date ?? parsed.from ?? today);
  const status = String(args.status ?? "ABSENT").toUpperCase();
  const allowed = ["PRESENT", "ABSENT", "LATE", "WORK_FROM_HOME", "HALF_DAY"];
  if (!allowed.includes(status)) {
    return { ok: false, text: "Status must be present, absent, late, work from home, or half day." };
  }

  let employeeId = String(args.employeeId ?? "");
  let label = "";
  if (!employeeId) {
    const q = String(args.name ?? parsePersonQuery(message));
    if (q.length < 2) {
      return { ok: false, text: "Who should I mark? Give a name, e.g. Mark Ali absent today." };
    }
    const people = await db.employee.findMany({
      where: {
        ...employeeTenantWhere(ctx.companyId),
        status: { notIn: ["TERMINATED"] },
        ...nameWhere(q),
      },
      select: { id: true, empCode: true, firstName: true, lastName: true },
      take: 5,
    });
    if (people.length === 0) {
      return { ok: true, text: `No employee matched “${q}”.` };
    }
    if (people.length > 1) {
      return {
        ok: true,
        text: `I found more than one person. Reply with the code to mark ${status}: ${people
          .map((p) => `${p.firstName} ${p.lastName} (${p.empCode})`)
          .join("; ")}.`,
      };
    }
    employeeId = people[0].id;
    label = `${people[0].firstName} ${people[0].lastName} (${people[0].empCode})`;
  } else {
    const emp = await db.employee.findFirst({
      where: { id: employeeId, ...employeeTenantWhere(ctx.companyId) },
      select: { empCode: true, firstName: true, lastName: true },
    });
    if (!emp) return { ok: false, text: "Employee not found in your company." };
    label = `${emp.firstName} ${emp.lastName} (${emp.empCode})`;
  }

  const day = parseLocalDateKey(dateKey);
  if (await hasApprovedLeaveOnDate(employeeId, day)) {
    return {
      ok: false,
      text: `${label} already has approved leave on ${dateKey}.`,
    };
  }
  const preview = `Mark ${label} ${status} on ${dateKey}.`;
  return {
    ok: true,
    text: preview + " Confirm to save.",
    confirm: {
      tool: "mark_attendance",
      args: { employeeId, date: dateKey, status },
      preview,
    },
  };
}

async function markAttendance(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, APPROVER_ROLES)) {
    return { ok: false, text: "You cannot mark attendance for others." };
  }
  const employeeId = String(args.employeeId ?? "");
  const dateKey = String(args.date ?? "");
  const status = String(args.status ?? "ABSENT").toUpperCase();
  const emp = await db.employee.findFirst({
    where: { id: employeeId, user: { companyId: ctx.companyId } },
    select: { id: true, firstName: true, lastName: true, empCode: true },
  });
  if (!emp) return { ok: false, text: "Employee not found in your company." };
  const day = parseLocalDateKey(dateKey);
  if (await hasApprovedLeaveOnDate(employeeId, day)) {
    return { ok: false, text: "Cannot mark attendance: approved leave on this date." };
  }
  await db.attendance.upsert({
    where: { employeeId_date: { employeeId, date: day } },
    create: {
      employeeId,
      companyId: ctx.companyId,
      date: day,
      status,
      notes: "Marked via EmpHCM assistant",
    },
    update: {
      companyId: ctx.companyId,
      status,
      notes: "Marked via EmpHCM assistant",
    },
  });
  const { revalidateModule } = await import("@/lib/revalidate");
  revalidateModule("attendance");
  return {
    ok: true,
    text: `${emp.firstName} ${emp.lastName} is marked ${status} for ${dateKey}.`,
  };
}

async function pendingLeave(ctx: AgentContext): Promise<ToolOutcome> {
  if (!hasAnyRole(ctx.role, APPROVER_ROLES)) {
    return { ok: false, text: "You cannot review company leave requests." };
  }
  const rows = await db.leaveRequest.findMany({
    where: { status: "PENDING", ...viaEmployee(ctx.companyId) },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: {
      id: true,
      fromDate: true,
      toDate: true,
      totalDays: true,
      employee: { select: { firstName: true, lastName: true, empCode: true } },
      leaveType: { select: { name: true } },
    },
  });
  if (rows.length === 0) {
    return { ok: true, text: "No pending leave requests." };
  }
  const lines = rows.map((r) => {
    const from = toLocalDateKey(r.fromDate);
    const to = toLocalDateKey(r.toDate);
    return `${r.employee.firstName} ${r.employee.lastName} (${r.employee.empCode}): ${r.leaveType.name} ${from} → ${to} (${r.totalDays}d)`;
  });
  return {
    ok: true,
    text: `${rows.length} pending. Open Leave to approve.\n${lines.join("\n")}`,
  };
}

function clockAt(d: Date | null | undefined, tz: string) {
  if (!d) return "";
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: tz,
  });
}

function namedList(
  rows: { firstName: string; lastName: string; empCode: string; time?: string }[],
  cap = 40
) {
  const slice = rows.slice(0, cap);
  const extra = rows.length > cap ? `, and ${rows.length - cap} more` : "";
  return (
    slice
      .map((p) =>
        p.time
          ? `${personLine(p)} ${p.time}`
          : personLine(p)
      )
      .join(", ") + extra
  );
}

function attendanceFocus(message: string): "absent" | "late" | "present" | "wfh" | "all" {
  const m = normalizeChat(message);
  const absent = /\babsent\b/.test(m);
  const late = /\blate\b/.test(m);
  const present = /\bpresent\b/.test(m);
  const wfh = /\b(wfh|work from home)\b/.test(m);
  if (absent && !late && !present) return "absent";
  if (late && !absent && !present) return "late";
  if (present && !absent && !late) return "present";
  if (wfh && !absent && !late && !present) return "wfh";
  return "all";
}

async function teamAttendance(
  ctx: AgentContext,
  args: Record<string, unknown> = {}
): Promise<ToolOutcome> {
  if (ctx.graphKind !== "admin" && ctx.graphKind !== "hr") {
    return { ok: false, text: "That list is only for HR and Admin." };
  }
  const tz = await tzFor(ctx);
  const today = companyTodayKey(tz);
  const day = await loadCompanyAttendanceDay({
    companyId: ctx.companyId,
    dateKey: today,
    timeZone: tz,
  });
  const withTime = (
    rows: {
      firstName: string;
      lastName: string;
      empCode: string;
      checkIn: Date | null;
    }[]
  ) =>
    rows.map((p) => ({
      firstName: p.firstName,
      lastName: p.lastName,
      empCode: p.empCode,
      time: clockAt(p.checkIn, tz),
    }));

  const focus = attendanceFocus(String(args.q ?? ""));
  if (focus === "absent") {
    if (day.absent.length === 0) {
      return { ok: true, text: `No one is absent today (${today}).` };
    }
    return {
      ok: true,
      text: `These ${day.absent.length} employees are absent today (${today}): ${namedList(withTime(day.absent))}.`,
    };
  }
  if (focus === "late") {
    if (day.late.length === 0) {
      return { ok: true, text: `No one is late today (${today}).` };
    }
    return {
      ok: true,
      text: `These ${day.late.length} employees are late today (${today}): ${namedList(withTime(day.late))}.`,
    };
  }
  if (focus === "present") {
    if (day.present.length === 0 && day.late.length === 0) {
      return { ok: true, text: `No one is marked present today (${today}).` };
    }
    const inOffice = [...day.present, ...day.late];
    return {
      ok: true,
      text: `These ${inOffice.length} employees are present today (${today}): ${namedList(withTime(inOffice))}.`,
    };
  }
  if (focus === "wfh") {
    if (day.wfh.length === 0) {
      return { ok: true, text: `No one is on work from home today (${today}).` };
    }
    return {
      ok: true,
      text: `These ${day.wfh.length} employees are WFH today (${today}): ${namedList(withTime(day.wfh))}.`,
    };
  }

  const parts = [
    `${today}: ${day.absent.length} absent, ${day.presentCard} present, ${day.late.length} late, ${day.wfh.length} WFH.`,
  ];
  if (day.absent.length) {
    parts.push(`Absent: ${namedList(withTime(day.absent))}.`);
  }
  if (day.late.length) {
    parts.push(`Late (check-in): ${namedList(withTime(day.late), 20)}.`);
  }
  if (day.present.length) {
    parts.push(`Present (check-in): ${namedList(withTime(day.present), 20)}.`);
  }
  if (day.wfh.length) {
    parts.push(`WFH: ${namedList(withTime(day.wfh), 20)}.`);
  }
  return { ok: true, text: parts.join(" ") };
}

async function whoOnLeave(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (ctx.graphKind !== "admin" && ctx.graphKind !== "hr") {
    return { ok: false, text: "That list is only for HR and Admin." };
  }
  const tz = await tzFor(ctx);
  const today = companyTodayKey(tz);
  const message = String(args.q ?? "");
  const period =
    periodFromMessage(message, today) ??
    ({ from: today, to: today, label: "today" } as const);
  const from = parseLocalDateKey(period.from);
  const to = parseLocalDateKey(period.to);
  const toEnd = new Date(to);
  toEnd.setHours(23, 59, 59, 999);

  const rows = await db.leaveRequest.findMany({
    where: {
      status: "APPROVED",
      fromDate: { lte: toEnd },
      toDate: { gte: from },
      ...viaEmployee(ctx.companyId),
    },
    orderBy: { fromDate: "asc" },
    take: 20,
    select: {
      fromDate: true,
      toDate: true,
      totalDays: true,
      employee: { select: { firstName: true, lastName: true, empCode: true } },
      leaveType: { select: { name: true } },
    },
  });
  if (rows.length === 0) {
    return { ok: true, text: `No approved leave overlapping ${period.label}.` };
  }
  const lines = rows.slice(0, 12).map((r) => {
    return `${personLine(r.employee)} · ${r.leaveType.name} ${toLocalDateKey(r.fromDate)} → ${toLocalDateKey(r.toDate)}`;
  });
  const extra = rows.length > 12 ? ` (+${rows.length - 12} more)` : "";
  return {
    ok: true,
    text: `${rows.length} approved leave(s) in ${period.label}.${extra}\n${lines.join("\n")}`,
  };
}

async function leaveApprovedCount(
  ctx: AgentContext,
  args: Record<string, unknown>
): Promise<ToolOutcome> {
  if (ctx.graphKind !== "admin" && ctx.graphKind !== "hr") {
    return { ok: false, text: "That count is only for HR and Admin." };
  }
  const tz = await tzFor(ctx);
  const today = companyTodayKey(tz);
  const message = String(args.q ?? "");
  const period =
    periodFromMessage(message, today) ??
    periodFromMessage("last month", today);
  if (!period) {
    return { ok: false, text: "Say last week or last month." };
  }
  const from = parseLocalDateKey(period.from);
  const to = parseLocalDateKey(period.to);
  const toEnd = new Date(to);
  toEnd.setHours(23, 59, 59, 999);

  const rows = await db.leaveRequest.findMany({
    where: {
      status: "APPROVED",
      fromDate: { lte: toEnd },
      toDate: { gte: from },
      ...viaEmployee(ctx.companyId),
    },
    select: { totalDays: true },
  });
  const days = rows.reduce((s, r) => s + (r.totalDays || 0), 0);
  return {
    ok: true,
    text: `${period.label}: ${rows.length} approved leave request(s), ${days} chargeable day(s).`,
  };
}

async function absentToday(ctx: AgentContext): Promise<ToolOutcome> {
  return teamAttendance(ctx);
}

/** LangChain tool wrappers — one per Phase 1 action. */
export function langchainToolsFor(ctx: AgentContext) {
  const names = TOOLS_BY_GRAPH[ctx.graphKind];
  const all = [
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "my_today", input, false)), {
      name: "my_today",
      description: "Today's attendance for the signed-in employee.",
      schema: empty,
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "leave_balance", input, false)), {
      name: "leave_balance",
      description: "Leave balances for the signed-in employee.",
      schema: empty,
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "apply_leave", input, false)), {
      name: "apply_leave",
      description: "Preview applying leave for the signed-in employee. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        fromDate: z.string().optional(),
        toDate: z.string().optional(),
        leaveType: z.string().optional(),
        reason: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "my_pay", input, false)), {
      name: "my_pay",
      description: "Live earnings estimate and latest payslips for the signed-in employee.",
      schema: z.object({ q: z.string().optional() }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "my_tasks", input, false)), {
      name: "my_tasks",
      description: "Tasks assigned to the signed-in employee.",
      schema: z.object({
        q: z.string().optional(),
        pending: z.boolean().optional(),
        detail: z.boolean().optional(),
        countOnly: z.boolean().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "submit_task", input, false)), {
      name: "submit_task",
      description: "Preview submitting the signed-in employee's own task work for review. Requires confirmation.",
      schema: z.object({ q: z.string().optional(), title: z.string().optional(), notes: z.string().optional() }),
    }),
    tool(async () => JSON.stringify(await runAgentTool(ctx, "my_training", {}, false)), {
      name: "my_training",
      description: "Training enrollments for the signed-in employee.",
      schema: empty,
    }),
    tool(async () => JSON.stringify(await runAgentTool(ctx, "my_reviews", {}, false)), {
      name: "my_reviews",
      description: "Performance reviews for the signed-in employee.",
      schema: empty,
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "my_requests", input, false)), {
      name: "my_requests",
      description: "Pending leave, expense, travel, ticket, regularization, and profile requests for the signed-in employee.",
      schema: z.object({ q: z.string().optional() }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "my_inbox", input, false)), {
      name: "my_inbox",
      description: "Unread community messages and notifications for the signed-in user.",
      schema: z.object({ q: z.string().optional(), detail: z.boolean().optional() }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "submit_regularization", input, false)), {
      name: "submit_regularization",
      description: "Preview a missed-punch / regularization request. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        date: z.string().optional(),
        checkIn: z.string().optional(),
        checkOut: z.string().optional(),
        reason: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "submit_expense", input, false)), {
      name: "submit_expense",
      description: "Preview an expense claim for the signed-in employee. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        title: z.string().optional(),
        amount: z.number().optional(),
        category: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "submit_travel", input, false)), {
      name: "submit_travel",
      description: "Preview a travel request for the signed-in employee. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        destination: z.string().optional(),
        fromDate: z.string().optional(),
        toDate: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "submit_ticket", input, false)), {
      name: "submit_ticket",
      description: "Preview a helpdesk ticket for the signed-in employee. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        title: z.string().optional(),
        category: z.string().optional(),
        priority: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "submit_profile", input, false)), {
      name: "submit_profile",
      description: "Preview a profile change request (phone/address/city). Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        phone: z.string().optional(),
        address: z.string().optional(),
        city: z.string().optional(),
      }),
    }),
    tool(async () => JSON.stringify(await runAgentTool(ctx, "clock_in", {}, false)), {
      name: "clock_in",
      description: "Preview clocking in now for the signed-in employee. Requires confirm.",
      schema: empty,
    }),
    tool(async () => JSON.stringify(await runAgentTool(ctx, "clock_out", {}, false)), {
      name: "clock_out",
      description: "Preview clocking out now for the signed-in employee. Requires confirm.",
      schema: empty,
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "request_payslip", input, false)), {
      name: "request_payslip",
      description: "Preview requesting official salary slips. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        monthCount: z.number().optional(),
        reason: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "enroll_training", input, false)), {
      name: "enroll_training",
      description: "Preview enrolling in a training course. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        title: z.string().optional(),
        available: z.boolean().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "community_dm", input, false)), {
      name: "community_dm",
      description: "Preview a Community DM to one coworker. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        body: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "community_post", input, false)), {
      name: "community_post",
      description: "Preview posting in a Community group channel. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        channel: z.string().optional(),
        body: z.string().optional(),
      }),
    }),
    tool(async () => JSON.stringify(await runAgentTool(ctx, "request_review", {}, false)), {
      name: "request_review",
      description: "Preview asking HR to share or schedule a performance review. Requires confirm.",
      schema: empty,
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "find_employee", input, false)), {
      name: "find_employee",
      description: "Search employees in this company by name or code.",
      schema: z.object({ q: z.string() }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "mark_attendance", input, false)), {
      name: "mark_attendance",
      description: "Preview marking an employee present/absent. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        employeeId: z.string().optional(),
        date: z.string().optional(),
        status: z.string().optional(),
      }),
    }),
    tool(async () => JSON.stringify(await runAgentTool(ctx, "pending_leave", {}, false)), {
      name: "pending_leave",
      description: "List pending leave requests for HR.",
      schema: empty,
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "team_attendance", input, false)), {
      name: "team_attendance",
      description: "Company attendance today: present/absent/late/on leave.",
      schema: empty,
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "who_on_leave", input, false)), {
      name: "who_on_leave",
      description: "Who had approved leave last week, last month, or a date range.",
      schema: z.object({ q: z.string().optional() }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "leave_approved_count", input, false)), {
      name: "leave_approved_count",
      description: "Count of approved leaves in last week or last month.",
      schema: z.object({ q: z.string().optional() }),
    }),
    tool(async () => JSON.stringify(await runAgentTool(ctx, "pending_inbox", {}, false)), {
      name: "pending_inbox",
      description: "Counts of pending leave, attendance fixes, expenses, travel, and payslip requests.",
      schema: empty,
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "decide_leave", input, false)), {
      name: "decide_leave",
      description: "Preview approve or reject a pending leave request. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        id: z.string().optional(),
        decision: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "decide_regularization", input, false)), {
      name: "decide_regularization",
      description: "Preview approve or reject a pending attendance fix. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        id: z.string().optional(),
        decision: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "decide_expense", input, false)), {
      name: "decide_expense",
      description: "Preview approve or reject a pending expense claim. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        id: z.string().optional(),
        decision: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "decide_travel", input, false)), {
      name: "decide_travel",
      description: "Preview approve or reject a pending travel request. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        id: z.string().optional(),
        decision: z.string().optional(),
      }),
    }),
    tool(async () => JSON.stringify(await runAgentTool(ctx, "pending_tickets", {}, false)), {
      name: "pending_tickets",
      description: "List open help-desk tickets.",
      schema: empty,
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "decide_ticket", input, false)), {
      name: "decide_ticket",
      description: "Preview resolve or close a ticket. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        id: z.string().optional(),
        status: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "decide_payslip", input, false)), {
      name: "decide_payslip",
      description: "Preview approve or reject a payslip request. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        id: z.string().optional(),
        decision: z.string().optional(),
        note: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "decide_profile", input, false)), {
      name: "decide_profile",
      description: "Preview approve or reject a profile change. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        id: z.string().optional(),
        decision: z.string().optional(),
        note: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "leave_balance_of", input, false)), {
      name: "leave_balance_of",
      description: "Leave remaining for a named employee.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        self: z.boolean().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "assign_task", input, false)), {
      name: "assign_task",
      description: "Preview assigning a task to an employee. Requires confirm. Same backend as Tasks page.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        title: z.string().optional(),
        assigneeId: z.string().optional(),
        dueDate: z.string().optional(),
        priority: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "given_tasks", input, false)), {
      name: "given_tasks",
      description: "Tasks this HR user assigned, optionally pending only.",
      schema: z.object({
        q: z.string().optional(),
        pending: z.boolean().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "payroll_status", input, false)), {
      name: "payroll_status",
      description: "Counts of draft/processed/paid payroll for a month.",
      schema: z.object({ q: z.string().optional() }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "employee_pay", input, false)), {
      name: "employee_pay",
      description: "One employee's payroll row for a month.",
      schema: z.object({ q: z.string().optional(), name: z.string().optional() }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "overtime_pending", input, false)), {
      name: "overtime_pending",
      description: "Pending overtime in a month.",
      schema: z.object({ q: z.string().optional() }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "run_payroll", input, false)), {
      name: "run_payroll",
      description: "Preview running company payroll. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        month: z.number().optional(),
        year: z.number().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "mark_paid", input, false)), {
      name: "mark_paid",
      description: "Preview marking processed payroll paid. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        month: z.number().optional(),
        year: z.number().optional(),
        employeeId: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "issue_letter", input, false)), {
      name: "issue_letter",
      description: "Preview issuing an HR letter or certificate. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        type: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "send_alert", input, false)), {
      name: "send_alert",
      description: "Preview sending a company alert. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        title: z.string().optional(),
        message: z.string().optional(),
        type: z.string().optional(),
      }),
    }),
    tool(async () => JSON.stringify(await runAgentTool(ctx, "reports_snapshot", {}, false)), {
      name: "reports_snapshot",
      description: "Fast workforce counts plus a link to Reports.",
      schema: empty,
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "onboarding_status", input, false)), {
      name: "onboarding_status",
      description: "Onboarding checklist for a named employee, or incomplete list.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "recruitment_status", input, false)), {
      name: "recruitment_status",
      description: "Open jobs and applicant counts.",
      schema: z.object({
        q: z.string().optional(),
        job: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "create_employee", input, false)), {
      name: "create_employee",
      description: "Preview creating an employee + login. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        email: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "edit_employee", input, false)), {
      name: "edit_employee",
      description: "Preview changing department, position, or salary. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "set_employee_status", input, false)), {
      name: "set_employee_status",
      description: "Preview activate or deactivate an employee. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        status: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "reset_password", input, false)), {
      name: "reset_password",
      description: "Preview resetting an employee login password. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "attendance_history", input, false)), {
      name: "attendance_history",
      description: "One person's attendance and approved leave in a date range.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "manpower_status", input, false)), {
      name: "manpower_status",
      description: "Planned vs filled headcount for a department or year.",
      schema: z.object({ q: z.string().optional() }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "move_applicant", input, false)), {
      name: "move_applicant",
      description: "Preview moving an applicant stage or scheduling an interview. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        status: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "start_review", input, false)), {
      name: "start_review",
      description: "Preview starting a performance review. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "training_status", input, false)), {
      name: "training_status",
      description: "Training courses and who completed or enrolled.",
      schema: z.object({
        q: z.string().optional(),
        course: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "start_separation", input, false)), {
      name: "start_separation",
      description: "Preview starting an exit / F&F. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "bulk_mark_attendance", input, false)), {
      name: "bulk_mark_attendance",
      description: "Preview marking a department or everyone present/absent. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        status: z.string().optional(),
        date: z.string().optional(),
        department: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "biometric_status", input, false)), {
      name: "biometric_status",
      description: "Physical / biometric punches for a person or today's unmatched count.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        date: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "add_holiday", input, false)), {
      name: "add_holiday",
      description: "List upcoming holidays, or preview adding one. Requires confirm to add.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        date: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "add_department", input, false)), {
      name: "add_department",
      description: "Preview adding a department. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        code: z.string().optional(),
      }),
    }),
    tool(async (input) => JSON.stringify(await runAgentTool(ctx, "add_leave_type", input, false)), {
      name: "add_leave_type",
      description: "Preview adding a leave type. Requires confirm.",
      schema: z.object({
        q: z.string().optional(),
        name: z.string().optional(),
        daysAllowed: z.number().optional(),
        isPaid: z.boolean().optional(),
      }),
    }),
  ];
  return all.filter((t) => names.includes(t.name));
}
