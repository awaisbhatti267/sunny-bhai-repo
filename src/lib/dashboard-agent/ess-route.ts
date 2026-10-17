import { normalizeChat } from "./parse";
import type { ChatTurn } from "./intent";

function historyBlob(history: ChatTurn[]) {
  return history.slice(-6).map((t) => t.content.toLowerCase()).join("\n");
}

function historyWantsLeave(history: ChatTurn[]) {
  return /\b(leave dates|apply .{0,40}leave|want leave|leave from|chutti|leave request)\b/.test(historyBlob(history));
}

function looksLikeDateReply(message: string) {
  const m = normalizeChat(message).replace(/[.,!?]/g, " ").replace(/\s+/g, " ").trim();
  if (!m || m.length > 70 || /\b(leave|expense|clock|check|ticket|pay|review|training|message)\b/.test(m)) return false;
  return /^(tomorrow|today|yesterday|kal)$/.test(m) ||
    /^\d{1,2}\s*(to|-|–|—)\s*\d{1,2}(\s+[a-z]{3,})?(\s+\d{4})?$/.test(m) ||
    /^\d{1,2}\s+[a-z]{3,}(\s+\d{4})?(\s*(to|-|–|—)\s*\d{1,2}(\s+[a-z]{3,})?(\s+\d{4})?)?$/.test(m) ||
    /^[a-z]{3,}\s+\d{1,2}(\s+\d{4})?(\s*(to|-|–|—)\s*[a-z]{3,}\s+\d{1,2}(\s+\d{4})?)?$/.test(m) ||
    /^\d{4}-\d{2}-\d{2}(\s*(to|-|–|—)\s*\d{4}-\d{2}-\d{2})?$/.test(m);
}

function looksLikeLeaveReasonReply(message: string) {
  const m = normalizeChat(message).replace(/[.,!?]/g, " ").replace(/\s+/g, " ").trim();
  if (!m || m.length > 180) return false;
  if (/\b(leave balance|leave type|pending leave|check my leave|my leave|apply for leave|apply leave|request leave|leave dates)\b/.test(m)) return false;
  return /\b(i am|i'm|my|going|home|karachi|lahore|islamabad|travel|visit|family|reason|because|wajah|need|want|urgent|personal|medical|office|seminar|training)\b/.test(m);
}

function looksLikeLeaveTypeReply(message: string) {
  const m = normalizeChat(message).trim();
  return /^(annual|annual leave|sick|sick leave|casual|casual leave|earned|earned leave|unpaid|unpaid leave)$/.test(m);
}

function looksLikeAttendanceCorrectionRequest(m: string) {
  const hasAttendanceContext = /\b(attendance|attendence|punch|check[- ]?in|check[- ]?out|hazri|regulariz|missed|wrong|fix|correction|request|apply)\b/.test(m);
  const hasSeminarContext = /\b(seminar|training|workshop|conference|session|hall\s*\d+|hall\s*[a-z]|busy at|attended|went to|at seminar|company arranged|arranged by the company)\b/.test(m);
  const hasTimeContext = /\b(\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:to|-|–|—)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/.test(m) || /\b(\d{1,2}\s*(?:am|pm)\s*(?:to|-|–|—)\s*\d{1,2}\s*(?:am|pm))\b/.test(m);
  const hasRequestIntent = /\b(request|send|submit|apply|fix|correction|missed|regulariz)\b/.test(m);

  if (hasSeminarContext && (hasRequestIntent || hasTimeContext || hasAttendanceContext)) return true;
  if (hasAttendanceContext && (hasSeminarContext || hasTimeContext)) return true;
  return false;
}

export function keywordEmployee(message: string, history: ChatTurn[] = []): { name: string; args: Record<string, unknown> } | null {
  const m = normalizeChat(message);
  const pick = (name: string, args: Record<string, unknown> = { q: message }) => ({ name, args });
  if (/\b(today'?s task|tasks? due today|what do i need to do today|what should i work on today)\b/.test(m)) return pick("my_tasks", { q: message });
  if (/\b(overdue|completed|done|in progress|in review|review tasks?|to do|todo|upcoming|pending|new tasks?)\b/.test(m) && (/\b(tasks?|work)\b/.test(m) || /\b(overdue|pending)\b/.test(m))) return pick("my_tasks", { q: message });
  if (/\b(tell me about|when is|who assigned|who sent|who gave|can i submit)\b/.test(m)) return pick("my_tasks", { q: message, detail: true });
  if (/\b(clock[- ]?out|check[- ]?out|punch out|time nikal)\b/.test(m) && !/\b(missed|regulariz|forgot)\b/.test(m)) return pick("clock_out", {});
  if (/\b(clock[- ]?in|check[- ]?in|punch in|hazri laga|time laga)\b/.test(m) && !/\b(missed|regulariz|forgot|didn't clock|did not clock)\b/.test(m)) return pick("clock_in", {});
  if (/\b(leave balance|remaining leave|kitni leave|kitni chutti|meri leave)\b/.test(m)) return pick("leave_balance", {});
  if (
    /\b(how many|count|kitni)\b/.test(m) &&
    /\b(leave|leaves|chutti)\b/.test(m) &&
    /\b(applied|requested|requests?|this month|current month|is mahine|iss mahine)\b/.test(m)
  ) {
    return pick("my_requests", { q: message });
  }
  if (/\b(leave|chutti)\b/.test(m) && !/\b(who is|who's|on leave|leave type|balance)\b/.test(m)) return pick("apply_leave");
  if (historyWantsLeave(history) && (looksLikeDateReply(message) || looksLikeLeaveReasonReply(message) || looksLikeLeaveTypeReply(message))) return pick("apply_leave", { q: message, history });
  if (looksLikeAttendanceCorrectionRequest(m)) return pick("submit_regularization");
  if (/\b(regulariz|missed punch|forgot (to )?clock|attendance fix|attendance (issue|problem|request|correction)|wrong (attendance|punch|hazri)|sort .{0,40}attendance|fix .{0,40}attendance|seminar.*attendance|attendance.*seminar|hall .*seminar|training.*attendance|seminar.*request|request.*seminar|seminar.*(10|11|12|1|2)|hall\s*[0-9]+.*seminar)\b/.test(m)) return pick("submit_regularization");
  if (/\b(my (pending )?requests?|pending requests?|meri pending|requests? of mine)\b/.test(m) || (/\bmy (expenses?|travels?|tickets?)\b/.test(m) && !/\b(submit|claim|add|raise|new)\b/.test(m)) || (/\bpending\b/.test(m) && /\b(leave|expense|travel|ticket|profile|punch|request)\b/.test(m) && /\b(my|mine|meri|i )\b/.test(m))) return pick("my_requests", {});
  if (/\b(expense|claim)\b/.test(m) && !/\b(approve|reject|decide)\b/.test(m)) return pick("submit_expense");
  if (/\b(travel|trip)\b/.test(m) && !/\b(who|which|approve|reject|decide)\b/.test(m)) return pick("submit_travel");
  if (/\b(raise (a )?ticket|submit (a )?ticket|helpdesk|open (a )?ticket)\b/.test(m) || (/\bticket\b/.test(m) && /\b(submit|raise|open|create|it issue|laptop)\b/.test(m))) return pick("submit_ticket");
  if (/\b(update (my )?profile|change (my )?(phone|address|city)|profile change)\b/.test(m)) return pick("submit_profile");
  if (/\b(enroll|enrol|join course|join training)\b/.test(m) && !/\b(my training|my courses?)\b/.test(m)) return pick("enroll_training");
  if ((/\b(payslips?|salary slips?)\b/.test(m) && /\b(request|official|bank|visa|loan|embassy)\b/.test(m)) || /\bofficial slips?\b/.test(m)) return pick("request_payslip");
  if (/\b(salary|pay|earning|income|net pay|take[- ]?home|gross|allowance|deduction|tax|payslip|salary slip)\b/.test(m)) return pick("my_pay", { q: message });
  if ((/\b(post|send|message|msg)\b/.test(m) && /\b(community group|#|channel|general)\b/.test(m) && !/\b(ko)\b/.test(m)) || (/\bcommunity group\b/.test(m) && /\b(msg|message|kaho|keh)\b/.test(m))) return pick("community_post");
  if ((/\b(message|msg|dm)\b/.test(m) && !/\b(new messages?|unread|notifications?)\b/.test(m)) || /\b(kaho|keh do|ko msg)\b/.test(m)) return pick("community_dm");
  if (/\b(available|open|new|which)\b/.test(m) && /\b(course|courses|training)\b/.test(m) && !/\b(enroll|enrol|join)\b/.test(m)) return pick("enroll_training", { q: "", available: true });
  if (/\b(community|unread|new messages?|notifications?|inbox)\b/.test(m) && !/\b(pending leave|expense|travel|send|post|msg kar|message)\b/.test(m)) return pick("my_inbox", {});
  if (/\b(what|which|tell)\b/.test(m) && /\b(unread|last|latest)\b/.test(m) && /\b(message|community|group)\b/.test(m)) return pick("my_inbox", { q: message, detail: true });
  if (/\b(how many|count|kitne|kitni)\b/.test(m) && /\b(tasks?|work)\b/.test(m) && /\b(pending|todo|open)\b/.test(m)) return pick("my_tasks", { q: message, pending: true, countOnly: true });
  if (/\b(submi?t|send|move)\b/.test(m) && /\b(task|work)\b/.test(m)) return pick("submit_task", { q: message, title: message });
  if (/\b(my|meray|today'?s?|last|latest)\b/.test(m) && /\b(tasks?|work)\b/.test(m)) return pick("my_tasks", { q: message, ...( /\bpending\b/.test(m) ? { pending: true } : {}), ...( /\b(detail|details|describe|description|full|explain|submitted)\b/.test(m) ? { detail: true } : {}) });
  if (/\b(tasks? (are )?assigned to me|what tasks)\b/.test(m)) return pick("my_tasks", { q: message, ...( /\bpending\b/.test(m) ? { pending: true } : {}) });
  if (/\b(tasks?|work)\b/.test(m) && /\b(detail|details|describe|description|full|explain)\b/.test(m)) return pick("my_tasks", { q: message, detail: true });
  if (/\b(tasks?|work)\b/.test(m)) return pick("my_tasks", { q: message });
  if (/\b(tasks?|work)\b/.test(m) && /\b(detail|details|describe|description|full|explain)\b/.test(m)) return pick("my_tasks", { q: message, detail: true });
  if (/\b(my training|my courses?|enrolled)\b/.test(m)) return pick("my_training", {});
  if (/\b(performance|appraisal|review)\b/.test(m) && /\b(request|send|ask|schedule|apply)\b/.test(m)) return pick("request_review");
  if (
    /\b(performance|appraisal|review|score|rating|strength|weakness|improvement|goal|behavior|behaviour|reviewer|reviewed)\b/.test(m) &&
    /\b(my|me|meri|for me|overall|last|latest|full|detail|details|tell|show|what|which|who)\b/.test(m)
  ) return pick("my_reviews", { q: message });
  if (/\b(my|meri)\b/.test(m) && /\b(today|aaj|attendance|check-?in|hazri)\b/.test(m)) return pick("my_today", {});
  if (/\b(today|aaj)\b/.test(m) && /\b(attendance|hazri|check-?in)\b/.test(m)) return pick("my_today", {});
  return null;
}
