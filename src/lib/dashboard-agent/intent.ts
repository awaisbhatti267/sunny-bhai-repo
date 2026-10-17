import { getOpenAI, openaiModel } from "@/lib/landing-chat/openai";
import type { GraphKind } from "./types";
import { TOOLS_BY_GRAPH } from "./types";

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type RoutedIntent = {
  name: string;
  args: Record<string, unknown>;
  say?: string;
};

const TOOL_HINT: Record<string, string> = {
  team_attendance:
    "Today's company attendance. Use for who is absent / present / late / WFH. Pass the user question in q so the tool answers ONLY that slice.",
  who_on_leave: "Who is on approved leave in a date range",
  leave_approved_count: "Count of approved leaves in a period",
  attendance_history: "One person's attendance history",
  mark_attendance:
    "Mark ONE person present/absent/late/WFH. Put full name OR emp code (EMP-020) in name. status=PRESENT|ABSENT|LATE|WORK_FROM_HOME|HALF_DAY",
  bulk_mark_attendance:
    "Mark a whole department or everyone. name/department = dept name. status=...",
  biometric_status: "Physical/biometric punches, unmatched punches, did X punch in",
  find_employee: "Search employee by name or code",
  create_employee: "Create employee + login",
  edit_employee: "Change dept/position/salary of an existing person",
  set_employee_status: "Activate or deactivate",
  reset_password: "Reset employee password",
  pending_inbox: "All pending HR queues",
  pending_leave: "Pending leave list",
  pending_tickets: "Open tickets",
  decide_leave: "Approve/reject leave. decision=APPROVED|REJECTED, name=person",
  decide_regularization: "Approve/reject missed punch. decision + name",
  decide_expense: "Approve/reject expense. decision + name",
  decide_travel: "Approve/reject travel. decision + name",
  decide_ticket: "Resolve/close ticket. status + name",
  decide_payslip: "Approve/reject payslip request. decision + name + note if reject",
  decide_profile: "Approve/reject profile change. decision + name + note if reject",
  leave_balance_of: "Leave balance of a named employee",
  leave_balance: "Signed-in user's own leave balance",
  apply_leave: "Signed-in user applying leave. Pass fromDate, toDate, leaveType, reason when known",
  my_today: "Signed-in user's own attendance today. Never other people",
  my_pay: "Signed-in user's own pay and latest payslip",
  my_tasks: "Tasks assigned TO the signed-in user. pending=true if they asked pending; countOnly=true for how many",
  submit_task: "Submit the signed-in user's own task work for manager review. Requires task title and optional notes. Confirm first",
  my_training: "Signed-in user's own training enrollments",
  my_reviews:
    "Signed-in user's own performance reviews. Preserve the full user question in q, including every requested field (overall score, KPI, behavior, rating, strengths, improvements, goals, reviewer). Return one tool call for combined review questions.",
  my_requests: "Signed-in user's own pending leave/expense/travel/ticket/regularization/profile",
  my_inbox: "Unread community messages and in-app notifications for the signed-in user only; detail=true reads recent joined-channel messages",
  submit_regularization:
    "Missed punch / attendance regularization for SELF. date, checkIn, checkOut HH:MM, reason",
  submit_expense: "Expense claim for SELF. title, amount, category, date",
  submit_travel: "Travel request for SELF. destination, fromDate, toDate",
  submit_ticket: "Helpdesk ticket for SELF. title, category IT|HR|ADMIN|FINANCE|FACILITIES, description",
  submit_profile: "Profile change request for SELF. phone, address, city. No file uploads",
  clock_in: "Clock in NOW for the signed-in employee (same as Attendance Check-in button). Not for other people",
  clock_out: "Clock out NOW for the signed-in employee (same as Attendance Check-out button)",
  request_payslip:
    "Request official salary slips for SELF. monthCount=1|2|3, reasonType=BANK_LOAN|VISA_EMBASSY|TAX|EMPLOYER_VERIFY|OTHER, reason=why. PDF stays on the page after HR approves",
  enroll_training: "Enroll SELF in an open training course. title=course name",
  community_dm:
    "Send a Community DM to one coworker by name. name=person, body=message text. Never dump a directory. If 2+ name matches, ask. Not salary or HR data",
  community_post:
    "Post a message in a Community group channel the user can join. channel=general or #name, body=text",
  request_review:
    "Ask HR to share or schedule a performance review for SELF (same as the Performance page button). Confirm first",
  assign_task: "Assign a task. name=assignee, title=task",
  given_tasks: "Tasks this HR assigned. pending=true if they asked pending tasks",
  payroll_status: "Payroll status for a month",
  employee_pay: "Someone else's salary/pay row. name=person",
  overtime_pending: "Pending overtime",
  run_payroll: "Run/process payroll",
  mark_paid: "Mark salary paid. name optional",
  issue_letter: "Issue HR letter. name=person",
  send_alert: "Send company alert",
  reports_snapshot: "Workforce reports snapshot",
  onboarding_status: "Onboarding status. name optional",
  recruitment_status: "Open jobs and applicants",
  manpower_status: "Headcount vs plan",
  move_applicant: "Move applicant / schedule interview / hire. name=applicant",
  start_review: "Start performance review. name=person",
  training_status: "Training enrollments",
  start_separation: "Start exit / F&F. name=person",
  add_holiday: "List or add holiday",
  add_department: "Add department",
  add_leave_type: "Add leave type",
};

const memory = new Map<string, ChatTurn[]>();

export function recallChatMemory(userId: string): ChatTurn[] {
  return memory.get(userId) ?? [];
}

export function rememberChatTurn(
  userId: string,
  user: string,
  assistant: string
) {
  const prev = memory.get(userId) ?? [];
  const next = [
    ...prev,
    { role: "user" as const, content: user.slice(0, 800) },
    { role: "assistant" as const, content: assistant.slice(0, 1200) },
  ].slice(-20);
  memory.set(userId, next);
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function copyArg(
  obj: Record<string, unknown>,
  key: string,
  args: Record<string, unknown>
) {
  const v = obj[key];
  if (v == null) return;
  if (typeof v === "string") {
    const s = v.trim();
    if (s) args[key] = s;
    return;
  }
  if (typeof v === "boolean" || typeof v === "number") args[key] = v;
}

const EXTRA_ARG_KEYS = [
  "title",
  "decision",
  "department",
  "date",
  "note",
  "fromDate",
  "toDate",
  "reason",
  "leaveType",
  "amount",
  "destination",
  "category",
  "priority",
  "phone",
  "address",
  "city",
  "country",
  "gender",
  "checkIn",
  "checkOut",
  "reasonType",
  "body",
  "channel",
  "course",
  "monthCount",
] as const;

async function llmJson(
  system: string,
  user: string,
  history: ChatTurn[]
): Promise<string> {
  const openai = getOpenAI();
  if (!openai) return "";
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 12000);
  const hist = history.slice(-10).map((t) => ({
    role: t.role,
    content: t.content.slice(0, 800),
  }));
  try {
    try {
      const completion = await openai.chat.completions.create(
        {
          model: openaiModel(),
          messages: [
            { role: "system", content: system },
            ...hist,
            { role: "user", content: user },
          ],
        },
        { signal: ac.signal }
      );
      return completion.choices[0]?.message?.content?.trim() ?? "";
    } catch {
      const res = await openai.responses.create(
        {
          model: openaiModel(),
          instructions: system,
          input: [...hist, { role: "user" as const, content: user }],
        },
        { signal: ac.signal }
      );
      return (res.output_text ?? "").trim();
    }
  } catch (err) {
    console.warn("[dashboard-agent/intent]", err);
    return "";
  } finally {
    clearTimeout(timer);
  }
}

function mergeHistory(userId: string, incoming?: ChatTurn[]): ChatTurn[] {
  const fromClient = (incoming ?? []).filter((t) => t.content?.trim());
  const fromMem = recallChatMemory(userId);
  const merged = [...fromMem, ...fromClient];
  const seen = new Set<string>();
  const out: ChatTurn[] = [];
  for (const t of merged) {
    const k = `${t.role}:${t.content.slice(0, 120)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ role: t.role, content: t.content });
  }
  return out.slice(-20);
}

/** LLM plans the HR task and picks exactly one allowed tool. Never invents HR data. */
export async function routeWithIntelligence(
  kind: GraphKind,
  message: string,
  opts?: { userId?: string; history?: ChatTurn[] }
): Promise<RoutedIntent | null> {
  const allowed = TOOLS_BY_GRAPH[kind];
  const catalog = allowed
    .map((name) => `- ${name}: ${TOOL_HINT[name] ?? name}`)
    .join("\n");
  const history = opts?.userId
    ? mergeHistory(opts.userId, opts.history)
    : opts?.history ?? [];

  const system =
    kind === "employee"
      ? `You are the first-pass AI analyst and router for the EmpHCM employee assistant.
    Analyze the user's full meaning and recent conversation before choosing a tool.
    First identify the intent, then extract any dates, reason, leave type, times, and other slots, then pick ONE tool that works on the signed-in employee's OWN data only.
    The tool performs validation and confirmation; you must never claim that a request was submitted yourself.
Return JSON only:
    {"intent":"attendance_correction|apply_leave|clock_in|clock_out|expense|travel|ticket|profile|pay|task|training|community|general","confidence":"high|medium|low","plan":"short plan","tool":"<tool name or none>","title":"","amount":"","destination":"","fromDate":"","toDate":"","reason":"","category":"","priority":"","phone":"","address":"","city":"","checkIn":"","checkOut":"","date":"","note":"","name":"","body":"","channel":"","monthCount":"","pending":false,"say":"only if tool is none"}

Tools:
${catalog}

Hard rules:
- Understand messy English, Roman Urdu, and typos.
- Use the recent conversation history to fill missing slots (dates, amount, destination, times, reason, and leave type). A short follow-up such as "Sep 30", "I am going home", or "sick leave" must continue the active request instead of becoming general help.
- For a leave request, route to apply_leave even when dates, reason, or leave type are incomplete; the tool will ask for the missing item. Never route a leave follow-up to none.
- For attendance correction, route to submit_regularization even when the user only supplies a reason, date, time, or proof detail in response to an earlier attendance question.
- NEVER answer about other employees, who is absent/late/present, marking others, onboarding, payroll run, letters, holidays, or departments. If asked, tool=none and say you can only help with their own EmpHCM requests.
- Attendance today → my_today. Leave balance → leave_balance. Apply leave / I want leave / leave tomorrow / leave from 14 to 16 Sep → apply_leave (even if dates are incomplete — the tool will ask).
- Own pay / earning / earnings / latest payslip / total monthly salary info → my_pay (even if they also said today). For total monthly salary, let the tool use the finalized processed net when available. Official slip request (bank/visa) → request_payslip. Payslip PDF download stays on the page (tool=none).
- Tasks assigned to me / today's task / task details → my_tasks. Submit my task/work (including "submit this task", "submi this task", or a task title followed by "submit") → submit_task with the task title when available; it shows a confirmation before saving. My enrollments → my_training. Available courses → enroll_training with available=true. Enroll in a course → enroll_training. My reviews → my_reviews. Request / send a performance review → request_review.
- "How many leave requests did I apply this month?" is a leave-history question, not leave balance or apply_leave. Use my_requests only if it can answer from live records; otherwise say that leave history is available on the Leave page.
- "What is my today's earning?" is a daily earning question. If the live earnings tool only returns monthly estimated net, state that clearly instead of presenting monthly net as today's earning.
- My pending leave/expense/travel/ticket/punch/profile/payslip → my_requests.
- Community unread / new messages / notifications → my_inbox.
- Message a person in Community (Ali ko msg / DM) → community_dm with name + body. Confirm first. If two people match, ask. Never list the whole company.
- Post in a community group / #general → community_post with body. Confirm first. Do not moderate.
- Attendance issue / missed punch / wrong punch / sort out attendance / regularization → submit_regularization (checkIn/checkOut as HH:MM). This also includes natural phrases like seminar attendance, training, busy in hall, workshop, conference, or "I was at seminar from 10 to 2". Ask for the exact corrected time range, reason, and proof before submitting. Do not submit immediately if any detail is missing.
- Expense claim → submit_expense. Travel → submit_travel. Ticket/helpdesk → submit_ticket.
- Change phone/address/city → submit_profile. File/document upload stays on Settings (tool=none).
- Check in / clock in / hazri laga / time laga → clock_in. Check out / clock out → clock_out. Confirm first. Not for other people.
- If the previous bot message asked for leave dates, reason, or leave type and the user replies with a date, reason, or type only, tool=apply_leave. If the reason or leave type is missing, let the tool ask for it before final confirmation.
- Never invent balances, amounts, or statuses. The tool loads live data.
- Writes show a Confirm card after the tool. Do not claim saved until Confirm.
- If greeting only, tool=none and a one-line hello in say.`
      : `You are the EmpHCM HR Manager copilot router.
First think of a short plan (1-3 steps). Then pick ONE tool that actually performs the work against live HR data.
Return JSON only:
{"plan":"short plan","tool":"<tool name or none>","name":"person or emp code","status":"","title":"","decision":"","department":"","date":"","note":"","pending":false,"say":"only if tool is none"}

Tools:
${catalog}

Hard rules:
- Understand messy English, Roman Urdu, and typos (presnet=present, salry=salary, whi=who, muhaamad=muhammad).
- Use conversation history. If the bot listed two people and the user replies with EMP-020 or a full name, route mark_attendance (or the same pending write) with that code/name.
- First name + last name must stay together in "name" (Iqra Manzoor not just Iqra). Prefer emp codes when the user pasted one.
- who is absent → team_attendance (do not add extra people). who is late → team_attendance. who is present → team_attendance.
- Mark one person → mark_attendance. Mark a department/everyone → bulk_mark_attendance.
- Salary of someone else → employee_pay. Own pay → my_pay.
- Pending tasks → given_tasks with pending=true.
- Approve/reject + leave/expense/travel/ticket/payslip/profile → the matching decide_* tool.
- CSV import, file upload, clock-in button, branding, letter template editing, simulate punch → tool=none and say they must use the page.
- Never invent counts, salaries, or names. The tool will load real data.
- Writes are previewed (Confirm) by the app after the tool runs. Do not claim saved until Confirm.
- If greeting only, tool=none and a one-line hello in say.`;

  const raw = await llmJson(system, message, history);
  if (!raw) return null;
  const obj = parseJsonObject(raw);
  if (!obj) return null;
  const tool = String(obj.tool ?? "none").trim();
  if (tool === "none") {
    const say = String(obj.say ?? "").trim();
    return say ? { name: "", args: {}, say } : null;
  }
  if (!allowed.includes(tool)) return null;
  const args: Record<string, unknown> = { q: message };
  copyArg(obj, "name", args);
  copyArg(obj, "status", args);
  for (const key of EXTRA_ARG_KEYS) copyArg(obj, key, args);
  if (obj.pending === true) args.pending = true;
  if (typeof args.status === "string") {
    args.status = String(args.status).toUpperCase();
  }
  if (typeof args.decision === "string") {
    args.decision = String(args.decision).toUpperCase();
  }
  if (tool === "apply_leave") args.history = history;
  return { name: tool, args };
}

/**
 * Final employee answer pass. The backend remains the source of truth; this
 * pass may only organize verified data for the original question.
 */
export async function formatEmployeeAnswer(
  question: string,
  tool: string,
  backendText: string,
  backendData?: unknown
): Promise<string> {
  const openai = getOpenAI();
  if (!openai) return backendText;
  const verified = JSON.stringify({ data: backendData ?? null, text: backendText }).slice(0, 12000);
  const system = `You are the final response formatter for the EmpHCM employee assistant.
Use ONLY the verified backend result below. Answer the original employee question directly.
Do not invent, infer, recalculate, or add records. Do not mention agents, routers, prompts, JSON, or internal reasoning.
If the result does not contain the requested information, say it is not available and do not substitute unrelated data.
Return clean plain text with short headings or bullets when useful. Keep the answer concise.

Tool: ${tool}
Verified backend result:
${verified}`;
  const raw = await llmJson(system, question, []);
  return raw || backendText;
}
