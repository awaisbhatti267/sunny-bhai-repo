import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { AgentContext, GraphKind } from "./types";
import { TOOLS_BY_GRAPH } from "./types";
import {
  normalizeChat,
  parseApproveReject,
  parseAttendanceStatus,
  parsePersonQuery,
  parseReviewNote,
  parseTicketStatus,
  parseAssignTask,
} from "./parse";
import { runAgentTool } from "./tools";
import { graphKindForRole } from "./roles";
import { routeWithIntelligence, type ChatTurn } from "./intent";

export const AgentState = Annotation.Root({
  message: Annotation<string>(),
  userId: Annotation<string>(),
  companyId: Annotation<string>(),
  role: Annotation<string>(),
  graphKind: Annotation<GraphKind>(),
  executeWrite: Annotation<boolean>(),
  historyJson: Annotation<string>(),
  toolName: Annotation<string>(),
  toolArgsJson: Annotation<string>(),
  reply: Annotation<string>(),
  confirmJson: Annotation<string>(),
});

type State = typeof AgentState.State;

function ctxFrom(state: State): AgentContext {
  return {
    userId: state.userId,
    companyId: state.companyId,
    role: state.role,
    graphKind: state.graphKind,
  };
}

function helpText(kind: GraphKind) {
  if (kind === "admin" || kind === "hr") {
    return "I can perform HR Manager dashboard work from chat (same access as your role). Say it in any wording — who is absent, mark Ali present, salary of Ahmed, pending tasks, unmatched punches. File uploads, CSV import, clock-in button, and branding stay on the page.";
  }
  return "I can do your own EmpHCM work: check in/out, leave, expenses, travel, tickets, official payslip request, training enroll, profile change, and Community — message a person or post in a group. Document upload, password change, and payslip PDF stay on the page.";
}

function employeeStayOnPage(message: string): string | null {
  const m = normalizeChat(message);
  if (/\b(download|pdf|print)\b/.test(m) && /\b(payslip|salary slip)\b/.test(m)) {
    return "Open your payslip on the dashboard to download the PDF. I can show your earnings here.";
  }
  if (
    /\b(upload|attach|document|cnic|receipt photo)\b/.test(m) &&
    !/\b(expense|ticket)\b/.test(m)
  ) {
    return "File uploads stay on the page (Settings or the request form). I can submit a profile/phone/address change without files.";
  }
  return null;
}

function employeeRefuse(message: string): string | null {
  const m = normalizeChat(message);
  if (
    /\b(who is|who's|who are|kaun|which employees?)\b/.test(m) &&
    /\b(absent|present|late|on leave|wfh)\b/.test(m)
  ) {
    return "I can only show your own attendance — not the team. Ask HR, or open Attendance if you have access.";
  }
  if (
    /\bmark\b/.test(m) &&
    /\b(absent|present|late|wfh|work from home)\b/.test(m)
  ) {
    return "Employees cannot mark other people's attendance. Say Check in for your own punch, or submit a missed-punch request.";
  }
  if (
    /\b(add|create|hire)\b/.test(m) &&
    /\b(employee|intern|staff)\b/.test(m)
  ) {
    return "Onboarding is an HR action. I can only help with your own EmpHCM requests.";
  }
  if (/\b(run|process|generate)\b/.test(m) && /\bpayroll\b/.test(m)) {
    return "Payroll run is HR/Finance only. I can show your own earnings.";
  }
  if (
    /\b(letter|noc|certificate)\b/.test(m) &&
    !/\b(my|meri)\b/.test(m)
  ) {
    return "HR letters are issued by HR. I can help with your leave, attendance, expenses, and tickets.";
  }
  if (/\b(holiday|department|leave type)\b/.test(m) && /\b(add|create|new)\b/.test(m)) {
    return "Company setup is HR-only. I can help with your own requests.";
  }
  return null;
}

function keywordEmployee(message: string): { name: string; args: Record<string, unknown> } | null {
  const m = normalizeChat(message);
  const pick = (name: string, args: Record<string, unknown> = { q: message }) => ({
    name,
    args,
  });

  if (
    /\b(clock[- ]?out|check[- ]?out|punch out|time nikal)\b/.test(m) &&
    !/\b(missed|regulariz|forgot)\b/.test(m)
  ) {
    return pick("clock_out", {});
  }
  if (
    /\b(clock[- ]?in|check[- ]?in|punch in|hazri laga|time laga)\b/.test(m) &&
    !/\b(missed|regulariz|forgot|didn't clock|did not clock)\b/.test(m)
  ) {
    return pick("clock_in", {});
  }

  if (
    /\b(apply leave|leave apply|request leave|chutti|apply for leave)\b/.test(m) ||
    (/\b(apply|request)\b/.test(m) && /\bleave\b/.test(m))
  ) {
    return pick("apply_leave");
  }
  if (
    /\b(leave balance|remaining leave|kitni leave|kitni chutti|meri leave)\b/.test(m)
  ) {
    return pick("leave_balance", {});
  }
  if (
    /\b(regulariz|missed punch|forgot (to )?clock|attendance fix)\b/.test(m)
  ) {
    return pick("submit_regularization");
  }
  if (
    /\b(my (pending )?requests?|pending requests?|meri pending)\b/.test(m) ||
    (/\bmy (expenses?|travels?|tickets?)\b/.test(m) &&
      !/\b(submit|claim|add|raise|new)\b/.test(m)) ||
    (/\bpending\b/.test(m) &&
      /\b(leave|expense|travel|ticket|profile|punch)\b/.test(m) &&
      /\b(my|meri|i )\b/.test(m))
  ) {
    return pick("my_requests", {});
  }
  if (
    /\b(expense|claim)\b/.test(m) &&
    !/\b(approve|reject|decide)\b/.test(m)
  ) {
    return pick("submit_expense");
  }
  if (
    /\b(travel|trip)\b/.test(m) &&
    !/\b(who|which|approve|reject|decide)\b/.test(m)
  ) {
    return pick("submit_travel");
  }
  if (
    /\b(raise (a )?ticket|submit (a )?ticket|helpdesk|open (a )?ticket)\b/.test(m) ||
    (/\bticket\b/.test(m) && /\b(submit|raise|open|create|it issue|laptop)\b/.test(m))
  ) {
    return pick("submit_ticket");
  }
  if (
    /\b(update (my )?profile|change (my )?(phone|address|city)|profile change)\b/.test(
      m
    )
  ) {
    return pick("submit_profile");
  }
  if (
    /\b(enroll|enrol|join course|join training)\b/.test(m) &&
    !/\b(my training|my courses?)\b/.test(m)
  ) {
    return pick("enroll_training");
  }
  if (
    (/\b(payslip|salary slip)\b/.test(m) &&
      /\b(request|official|bank|visa|loan|embassy)\b/.test(m)) ||
    /\bofficial slips?\b/.test(m)
  ) {
    return pick("request_payslip");
  }
  if (
    (/\b(post|send|message|msg)\b/.test(m) &&
      /\b(community group|#|channel|general)\b/.test(m) &&
      !/\b(ko)\b/.test(m)) ||
    (/\bcommunity group\b/.test(m) && /\b(msg|message|kaho|keh)\b/.test(m))
  ) {
    return pick("community_post");
  }
  if (
    (/\b(message|msg|dm)\b/.test(m) &&
      !/\b(new messages?|unread|notifications?)\b/.test(m)) ||
    /\b(kaho|keh do|ko msg)\b/.test(m)
  ) {
    return pick("community_dm");
  }
  if (
    /\b(community|unread|new messages?|notifications?|inbox)\b/.test(m) &&
    !/\b(pending leave|expense|travel|send|post|msg kar|message)\b/.test(m)
  ) {
    return pick("my_inbox", {});
  }
  if (/\b(my tasks?|tasks assigned to me|meray tasks?)\b/.test(m)) {
    return pick("my_tasks", {
      q: message,
      ...( /\bpending\b/.test(m) ? { pending: true } : {}),
    });
  }
  if (/\btasks?\b/.test(m) && /\bpending\b/.test(m) && /\b(my|meri)\b/.test(m)) {
    return pick("my_tasks", { q: message, pending: true });
  }
  if (/\b(my training|my courses?|enrolled)\b/.test(m)) {
    return pick("my_training", {});
  }
  if (/\b(my (performance )?review|my appraisal|meri review)\b/.test(m)) {
    return pick("my_reviews", {});
  }
  if (/\b(payslip|salary|earnings|net pay)\b/.test(m)) {
    return pick("my_pay", {});
  }
  if (/\b(my|meri)\b/.test(m) && /\b(today|aaj|attendance|check-?in|hazri)\b/.test(m)) {
    return pick("my_today", {});
  }
  if (/\b(today|aaj)\b/.test(m) && /\b(attendance|hazri|check-?in)\b/.test(m)) {
    return pick("my_today", {});
  }
  return null;
}

function keywordTool(kind: GraphKind, message: string): { name: string; args: Record<string, unknown> } | null {
  if (kind === "employee") {
    return keywordEmployee(message);
  }
  const m = normalizeChat(message);
  const allowed = TOOLS_BY_GRAPH[kind];
  const pick = (name: string, args: Record<string, unknown> = { q: message }) =>
    allowed.includes(name) ? { name, args } : null;

  if (
    /\b(letter|letters|certificate|cert|noc)\b/.test(m) &&
    !/\btemplate\b/.test(m)
  ) {
    return pick("issue_letter", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (/\b(alert|announce|announcement)\b/.test(m)) {
    return pick("send_alert", { q: message });
  }
  if (
    /\bholidays?\b/.test(m) &&
    !/\b(alert|announce|announcement|send)\b/.test(m)
  ) {
    return pick("add_holiday", { q: message });
  }
  if (
    /\b(add|create|new)\b/.test(m) &&
    /\b(department|dept)\b/.test(m) &&
    !/\b(employee|intern|staff|change|update|move|set)\b/.test(m)
  ) {
    return pick("add_department", { q: message });
  }
  if (/\b(add|create|new)\b/.test(m) && /\bleave types?\b/.test(m)) {
    return pick("add_leave_type", { q: message });
  }
  if (/\b(onboarding|joining checklist|induction)\b/.test(m)) {
    return pick("onboarding_status", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (/\b(manpower|headcount)\b/.test(m)) {
    return pick("manpower_status", { q: message });
  }
  if (
    /\b(training|course|enrollments?|enrolled)\b/.test(m) ||
    (/\bwho completed\b/.test(m) && !/\b(onboarding|leave)\b/.test(m))
  ) {
    return pick("training_status", { q: message });
  }
  if (
    /\b(performance review|start (a )?review|q[1-4]\s+review|annual review)\b/.test(
      m
    ) ||
    (/\breview\b/.test(m) && /\b(start|q[1-4]|annual|performance)\b/.test(m))
  ) {
    return pick("start_review", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (
    /\b(start exit|separation|resign|full and final|f&f|fnf)\b/.test(m) ||
    (/\bexit\b/.test(m) && /\b(start|begin|initiate)\b/.test(m))
  ) {
    return pick("start_separation", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (
    (/\b(move|advance|schedule)\b/.test(m) &&
      /\b(interview|screening|applicant|candidate|stage|offer)\b/.test(m)) ||
    (/\bhire\b/.test(m) && /\b(applicant|candidate)\b/.test(m))
  ) {
    return pick("move_applicant", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (
    /\b(recruit|applicant|applicants|applications?|open jobs?|job posting|hiring)\b/.test(
      m
    ) ||
    (/\bjob\b/.test(m) && /\b(applicant|application|open|how many)\b/.test(m))
  ) {
    return pick("recruitment_status", { q: message });
  }
  if (
    /\b(workforce report|reports snapshot|analytics)\b/.test(m) ||
    (/\breports?\b/.test(m) && !/\b(leave|payroll|expense)\b/.test(m))
  ) {
    return pick("reports_snapshot", {});
  }
  if (/\b(reset password|password reset|temporary password|temp password)\b/.test(m)) {
    return pick("reset_password", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (/\b(deactivat|make inactive|disable login)\b/.test(m)) {
    return pick("set_employee_status", {
      q: message,
      name: parsePersonQuery(m),
      status: "INACTIVE",
    });
  }
  if (/\b(re-?activat|enable login)\b/.test(m)) {
    return pick("set_employee_status", {
      q: message,
      name: parsePersonQuery(m),
      status: "ACTIVE",
    });
  }
  if (
    /\b(add|create|hire)\b/.test(m) &&
    /\b(employee|intern|staff)\b/.test(m) &&
    !/\b(holiday|alert|task|letter|department|position|template)\b/.test(m)
  ) {
    return pick("create_employee", { q: message });
  }
  if (
    /\b(change|update|set|move)\b/.test(m) &&
    /\b(department|dept|salary|position|title|designation)\b/.test(m) &&
    !/\b(interview|stage)\b/.test(m)
  ) {
    return pick("edit_employee", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (
    /\bmove\b/.test(m) &&
    /\bto\b/.test(m) &&
    !/\b(interview|stage|task)\b/.test(m)
  ) {
    return pick("edit_employee", {
      q: message,
      name: parsePersonQuery(m),
    });
  }

  const decision = parseApproveReject(m);
  if (
    (/\b(assign|give)\b/.test(m) && /\btask\b/.test(m)) ||
    /\bassign\s+\S.+\s+to\b/.test(m) ||
    /\bko\s+task\b/.test(m)
  ) {
    const parsed = parseAssignTask(message);
    return pick("assign_task", {
      q: message,
      name: parsed.name,
      title: parsed.title,
    });
  }
  if (
    /\b(tasks i (assigned|gave)|i assigned|assigned tasks|maine task)\b/.test(m)
  ) {
    return pick("given_tasks", { q: message });
  }
  if (
    /\btasks?\b/.test(m) &&
    /\bpending\b/.test(m) &&
    !/\b(leave|expense|ticket|payslip|profile)\b/.test(m)
  ) {
    return pick("given_tasks", { q: message, pending: true });
  }
  if (/\b(ticket|tickets|helpdesk)\b/.test(m)) {
    const ticketStatus = parseTicketStatus(m);
    if (ticketStatus) {
      return pick("decide_ticket", {
        q: message,
        name: parsePersonQuery(m),
        status: ticketStatus,
        note: parseReviewNote(message),
      });
    }
    return pick("pending_tickets", {});
  }
  if (decision && /\b(payslip|salary slip)\b/.test(m)) {
    return pick("decide_payslip", {
      q: message,
      name: parsePersonQuery(m),
      decision,
      note: parseReviewNote(message),
    });
  }
  if (decision && /\b(profile|bank account|personal (detail|info))\b/.test(m)) {
    return pick("decide_profile", {
      q: message,
      name: parsePersonQuery(m),
      decision,
      note: parseReviewNote(message),
    });
  }
  if (
    /\b(run|process|generate)\b/.test(m) &&
    /\bpayroll\b/.test(m)
  ) {
    return pick("run_payroll", { q: message });
  }
  if (
    (/\bmark\b/.test(m) && /\bpaid\b/.test(m)) ||
    /\b(salary paid|mark paid|paid salary|salary ko paid)\b/.test(m)
  ) {
    return pick("mark_paid", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (/\bovertime\b/.test(m)) {
    return pick("overtime_pending", { q: message });
  }
  if (/\bpayroll\b/.test(m) && !/\brequest\b/.test(m)) {
    return pick("payroll_status", { q: message });
  }
  if (
    /\b(salary|net pay)\b/.test(m) &&
    !/\b(my|meri)\b/.test(m) &&
    !/\bpaid\b/.test(m)
  ) {
    return (
      pick("employee_pay", {
        q: message,
        name: parsePersonQuery(m),
      }) ?? pick("my_pay", { q: message })
    );
  }
  if (decision && /\b(expense|claim)\b/.test(m)) {
    return pick("decide_expense", {
      q: message,
      name: parsePersonQuery(m),
      decision,
    });
  }
  if (decision && /\b(travel|trip)\b/.test(m)) {
    return pick("decide_travel", {
      q: message,
      name: parsePersonQuery(m),
      decision,
    });
  }
  if (
    decision &&
    /\b(regulariz|missed punch|attendance fix|punch)\b/.test(m)
  ) {
    return pick("decide_regularization", {
      q: message,
      name: parsePersonQuery(m),
      decision,
    });
  }
  if (decision && /\bleave\b/.test(m)) {
    return pick("decide_leave", {
      q: message,
      name: parsePersonQuery(m),
      decision,
    });
  }
  if (
    /^(show |list )?pending$/.test(m.trim()) ||
    /\b(pending inbox|approval inbox|all pending|sab pending|any pending)\b/.test(
      m
    ) ||
    /\bwhat(?:'?s| is) pending\b/.test(m) ||
    /\b(kitna|kya)\s+pending\b/.test(m) ||
    /\bpending\s+(kya|hai|approvals?|queues?|expenses?|travel|claims?|fixes?|requests)\b/.test(
      m
    )
  ) {
    return pick("pending_inbox", {});
  }
  if (/\b(pending leave|leave pending|leave requests?)\b/.test(m)) {
    return pick("pending_leave", {});
  }
  if (
    /\b(leave balance|remaining leave|kitni leave|kitni chutti)\b/.test(m) ||
    (/\b(remaining|kitni)\b/.test(m) && /\b(leave|annual|casual|sick)\b/.test(m))
  ) {
    if (/\b(my|meri)\b/.test(m)) {
      return (
        pick("leave_balance", {}) ??
        pick("leave_balance_of", { self: true, q: message })
      );
    }
    return pick("leave_balance_of", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (
    /\b(biometric|physical attendance|fingerprint)\b/.test(m) ||
    (/\bpunch/.test(m) &&
      !/\b(missed|regulariz|fix|approve|reject|deny|decline)\b/.test(m))
  ) {
    return pick("biometric_status", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (
    /\bmark\b/.test(m) &&
    /\b(absent|present|late|wfh|work from home|half[ -]?day)\b/.test(m)
  ) {
    const status = parseAttendanceStatus(m) ?? "PRESENT";
    if (
      /\b(all|everyone|entire team|whole company|department|dept)\b/.test(m)
    ) {
      return pick("bulk_mark_attendance", { q: message, status });
    }
    return pick("mark_attendance", {
      q: message,
      name: parsePersonQuery(m),
      status,
    });
  }
  if (
    /\b(how many|kitni|count)\b/.test(m) &&
    /\b(leave|approved)\b/.test(m)
  ) {
    return pick("leave_approved_count", { q: message });
  }
  if (
    /\b(on leave|at leave|leave par)\b/.test(m) ||
    (/\b(who|which|kaun).{0,40}\bleave\b/.test(m) &&
      !/\bpending\b/.test(m))
  ) {
    return pick("who_on_leave", { q: message });
  }
  if (
    parsePersonQuery(m).length >= 2 &&
    /\b(attendance|hazri|history)\b/.test(m) &&
    !/\bmark\b/.test(m) &&
    !/\b(my|meri|team|who|absent|present|late)\b/.test(m)
  ) {
    return pick("attendance_history", {
      q: message,
      name: parsePersonQuery(m),
    });
  }
  if (
    /\b(absent|present|late|who is in|hazri|team attendance)\b/.test(m) &&
    !/\bmark\b/.test(m) &&
    !/\bmy\b|\bmeri\b/.test(m)
  ) {
    return pick("team_attendance", { q: message });
  }
  if (/\b(find|search|employee named)\b/.test(m)) {
    return pick("find_employee", { q: parsePersonQuery(m) || message });
  }
  if (/\b(apply leave|leave apply|request leave|chutti)\b/.test(m)) {
    return pick("apply_leave", { q: message });
  }
  if (/\b(leave balance|meri leave|remaining leave|kitni leave)\b/.test(m)) {
    return pick("leave_balance", {});
  }
  if (/\b(payslip|salary|earnings|meri salary|net pay)\b/.test(m)) {
    if (/\b(my|meri)\b/.test(m)) {
      return pick("my_pay", {});
    }
    return (
      pick("employee_pay", {
        q: message,
        name: parsePersonQuery(m),
      }) ?? pick("my_pay", {})
    );
  }
  if (/\b(my|meri)\b/.test(m) && /\b(today|aaj|attendance|check-?in|hazri)\b/.test(m)) {
    return pick("my_today", {});
  }
  return null;
}

async function routeNode(state: State) {
  const message = state.message.trim();
  let history: ChatTurn[] = [];
  try {
    history = JSON.parse(state.historyJson || "[]") as ChatTurn[];
  } catch {
    history = [];
  }
  const intel = await routeWithIntelligence(state.graphKind, message, {
    userId: state.userId,
    history,
  });
  if (intel?.say && !intel.name) {
    return { toolName: "", reply: intel.say, confirmJson: "" };
  }
  const hit = intel?.name
    ? { name: intel.name, args: intel.args }
    : keywordTool(state.graphKind, message);
  if (hit) {
    return {
      toolName: hit.name,
      toolArgsJson: JSON.stringify(hit.args),
      reply: "",
      confirmJson: "",
    };
  }
  if (state.graphKind === "employee") {
    const stay = employeeStayOnPage(message);
    if (stay) {
      return { toolName: "", reply: stay, confirmJson: "" };
    }
    const refused = employeeRefuse(message);
    if (refused) {
      return { toolName: "", reply: refused, confirmJson: "" };
    }
  }
  return { toolName: "", reply: helpText(state.graphKind), confirmJson: "" };
}

async function executeNode(state: State) {
  const ctx = ctxFrom(state);
  let args: Record<string, unknown> = { q: state.message };
  try {
    args = JSON.parse(state.toolArgsJson || "{}") as Record<string, unknown>;
  } catch {
    /* keep default */
  }
  args.q = args.q ?? state.message;

  const outcome = await runAgentTool(
    ctx,
    state.toolName,
    args,
    state.executeWrite
  );

  return {
    reply: outcome.text,
    confirmJson: outcome.confirm ? JSON.stringify(outcome.confirm) : "",
  };
}

function routeAfter(state: State) {
  return state.toolName ? "execute" : "finish";
}

async function finishNode(state: State) {
  return { reply: state.reply };
}

function compileKind(kind: GraphKind) {
  return new StateGraph(AgentState)
    .addNode("route", routeNode)
    .addNode("execute", executeNode)
    .addNode("finish", finishNode)
    .addEdge(START, "route")
    .addConditionalEdges("route", routeAfter, {
      execute: "execute",
      finish: "finish",
    })
    .addEdge("execute", "finish")
    .addEdge("finish", END)
    .compile();
}

const graphs: Partial<Record<GraphKind, ReturnType<typeof compileKind>>> = {};

export function getAgentGraph(kind: GraphKind) {
  if (!graphs[kind]) graphs[kind] = compileKind(kind);
  return graphs[kind]!;
}

export function kindFromRole(role: string): GraphKind {
  return graphKindForRole(role);
}
