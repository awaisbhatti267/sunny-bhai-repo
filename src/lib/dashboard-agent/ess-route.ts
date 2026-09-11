import { normalizeChat } from "./parse";
import type { ChatTurn } from "./intent";

function historyBlob(history: ChatTurn[]) {
  return history
    .slice(-6)
    .map((t) => t.content.toLowerCase())
    .join("\n");
}

function historyWantsLeave(history: ChatTurn[]) {
  return /\b(leave dates|apply .{0,40}leave|want leave|leave from|chutti|leave request)\b/.test(
    historyBlob(history)
  );
}

function looksLikeDateReply(message: string) {
  const m = normalizeChat(message)
    .replace(/[.,!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!m || m.length > 70) return false;
  if (
    /\b(leave|expense|clock|check|ticket|pay|review|training|message)\b/.test(m)
  ) {
    return false;
  }
  return (
    /^(tomorrow|today|yesterday|kal)$/.test(m) ||
    /^\d{1,2}\s*(to|-|–|—)\s*\d{1,2}(\s+[a-z]{3,})?(\s+\d{4})?$/.test(m) ||
    /^\d{1,2}\s+[a-z]{3,}(\s+\d{4})?(\s*(to|-|–|—)\s*\d{1,2}(\s+[a-z]{3,})?(\s+\d{4})?)?$/.test(
      m
    ) ||
    /^\d{4}-\d{2}-\d{2}(\s*(to|-|–|—)\s*\d{4}-\d{2}-\d{2})?$/.test(m)
  );
}

export function keywordEmployee(
  message: string,
  history: ChatTurn[] = []
): { name: string; args: Record<string, unknown> } | null {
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
    /\b(leave balance|remaining leave|kitni leave|kitni chutti|meri leave)\b/.test(
      m
    )
  ) {
    return pick("leave_balance", {});
  }
  if (
    /\b(leave|chutti)\b/.test(m) &&
    !/\b(who is|who's|on leave|leave type|balance)\b/.test(m)
  ) {
    return pick("apply_leave");
  }
  if (historyWantsLeave(history) && looksLikeDateReply(message)) {
    return pick("apply_leave");
  }

  if (
    /\b(regulariz|missed punch|forgot (to )?clock|attendance fix|attendance (issue|problem|request|correction)|wrong (attendance|punch|hazri)|sort .{0,40}attendance|fix .{0,40}attendance)\b/.test(
      m
    )
  ) {
    return pick("submit_regularization");
  }

  if (
    /\b(my (pending )?requests?|pending requests?|meri pending|requests? of mine)\b/.test(m) ||
    (/\bmy (expenses?|travels?|tickets?)\b/.test(m) &&
      !/\b(submit|claim|add|raise|new)\b/.test(m)) ||
    (/\bpending\b/.test(m) &&
      /\b(leave|expense|travel|ticket|profile|punch|request)\b/.test(m) &&
      /\b(my|mine|meri|i )\b/.test(m))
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
    (/\b(payslips?|salary slips?)\b/.test(m) &&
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
  if (/\b(my tasks?|tasks? (are )?assigned to me|meray tasks?|what tasks)\b/.test(m)) {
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
  if (
    /\b(performance|appraisal|review)\b/.test(m) &&
    /\b(request|send|ask|schedule|apply)\b/.test(m)
  ) {
    return pick("request_review");
  }
  if (/\b(my (performance )?reviews?|my appraisal|meri review)\b/.test(m)) {
    return pick("my_reviews", {});
  }
  if (/\b(payslip|salary|earnings|net pay|meri salary)\b/.test(m)) {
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
