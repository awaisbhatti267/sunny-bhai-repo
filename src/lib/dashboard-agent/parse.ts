import { todayKeyInTimezone } from "@/lib/attendance-late";
import { parseLocalDateKey } from "@/lib/dates";

export const SMALL_TALK =
  /^(hi+|h+e+l+o+|hey+|yo|salam|salaam|assalamu?\s*alaikum|good\s+(morning|afternoon|evening)|how\s+are\s+you(?:\s+doing)?|how'?s\s+it\s+going|what'?s\s+up|sup|thanks?(?:\s+you)?|thx|ty|ok(?:ay)?|bye|goodbye|see\s+you)[\s!.?,]*$/i;

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export function companyTodayKey(timeZone?: string | null) {
  return todayKeyInTimezone(timeZone);
}

export function addDaysKey(key: string, days: number) {
  const d = parseLocalDateKey(key);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function iso(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Best-effort dates from chat text. */
export function parseDateRange(
  message: string,
  todayKey: string
): { from?: string; to?: string } {
  const lower = message.toLowerCase();
  if (/\byesterday|kal\s+pehle|pichle\s+din\b/.test(lower)) {
    const t = addDaysKey(todayKey, -1);
    return { from: t, to: t };
  }
  if (/\btomorrow|tomorow|tommorow|kal\b/.test(lower) && !/\btoday|aaj\b/.test(lower)) {
    const t = addDaysKey(todayKey, 1);
    return { from: t, to: t };
  }
  if (/\btoday|aaj\b/.test(lower) && !/\b\d{1,2}\s*(?:to|-|–|—)\s*\d{1,2}\b/.test(lower)) {
    return { from: todayKey, to: todayKey };
  }

  const isoHit = message.match(
    /(\d{4}-\d{2}-\d{2})\s*(?:to|-|–|—)\s*(\d{4}-\d{2}-\d{2})/i
  );
  if (isoHit) return { from: isoHit[1], to: isoHit[2] };

  const oneIso = message.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (oneIso && !/\bto\b/.test(lower)) return { from: oneIso[1], to: oneIso[1] };

  const year = Number(todayKey.slice(0, 4));
  const namedRange = message.match(
    /(\d{1,2})\s+([A-Za-z]{3,})(?:\s+(\d{4}))?\s*(?:to|-|–|—)\s*(\d{1,2})(?:\s+([A-Za-z]{3,}))?(?:\s+(\d{4}))?/i
  );
  if (namedRange) {
    const monthFrom = MONTHS[namedRange[2].toLowerCase()];
    const monthTo =
      MONTHS[(namedRange[5] || namedRange[2]).toLowerCase()] ?? monthFrom;
    if (monthFrom && monthTo) {
      const yFrom = namedRange[3] ? Number(namedRange[3]) : year;
      const yTo = namedRange[6] ? Number(namedRange[6]) : yFrom;
      return {
        from: iso(yFrom, monthFrom, Number(namedRange[1])),
        to: iso(yTo, monthTo, Number(namedRange[4])),
      };
    }
  }

  const monthFirstRange = message.match(
    /([A-Za-z]{3,})\s+(\d{1,2})(?:\s+(\d{4}))?\s*(?:to|-|–|—)\s*([A-Za-z]{3,})\s+(\d{1,2})(?:\s+(\d{4}))?/i
  );
  if (monthFirstRange) {
    const monthFrom = MONTHS[monthFirstRange[1].toLowerCase()];
    const monthTo = MONTHS[monthFirstRange[4].toLowerCase()];
    if (monthFrom && monthTo) {
      const yFrom = monthFirstRange[3] ? Number(monthFirstRange[3]) : year;
      const yTo = monthFirstRange[6] ? Number(monthFirstRange[6]) : yFrom;
      return {
        from: iso(yFrom, monthFrom, Number(monthFirstRange[2])),
        to: iso(yTo, monthTo, Number(monthFirstRange[5])),
      };
    }
  }

  const listRange = message.match(
    /(?:for|on|leave(?:\s+for)?|apply(?:ing)?\s+leave(?:\s+for)?|i\s+want\s+leave(?:\s+for)?)\s*(\d{1,2})\s*(?:,|and|&|to|-|–|—)\s*(\d{1,2})\s*([A-Za-z]{3,})?/i
  );
  if (listRange) {
    const month = MONTHS[(listRange[3] || "").toLowerCase()];
    const y = year;
    const from = month ? iso(y, month, Number(listRange[1])) : null;
    const to = month ? iso(y, month, Number(listRange[2])) : null;
    if (from && to) return { from, to };
  }

  const range = message.match(
    /(\d{1,2})\s*(?:to|-|–|—)\s*(\d{1,2})\s*([A-Za-z]+)/
  );
  if (range) {
    const month = MONTHS[range[3].toLowerCase()];
    if (month) {
      const y = year;
      return {
        from: iso(y, month, Number(range[1])),
        to: iso(y, month, Number(range[2])),
      };
    }
  }

  const monthRange = message.match(/(\d{1,2})\s+([A-Za-z]{3,})\s*(?:,|and|&)?\s*(\d{1,2})\s*([A-Za-z]{3,})?/i);
  if (monthRange) {
    const monthA = MONTHS[monthRange[2].toLowerCase()];
    const monthB = MONTHS[(monthRange[4] || monthRange[2]).toLowerCase()];
    if (monthA && monthB) {
      return {
        from: iso(year, monthA, Number(monthRange[1])),
        to: iso(year, monthB, Number(monthRange[3] || monthRange[1])),
      };
    }
  }

  const named = message.match(/(\d{1,2})\s+([A-Za-z]{3,})(?:\s+(\d{4}))?/);
  if (named) {
    const month = MONTHS[named[2].toLowerCase()];
    if (month) {
      const y = named[3] ? Number(named[3]) : year;
      const key = iso(y, month, Number(named[1]));
      return { from: key, to: key };
    }
  }

  const monthFirst = message.match(/([A-Za-z]{3,})\s+(\d{1,2})(?:\s+(\d{4}))?/i);
  if (monthFirst) {
    const month = MONTHS[monthFirst[1].toLowerCase()];
    if (month) {
      const y = monthFirst[3] ? Number(monthFirst[3]) : year;
      const key = iso(y, month, Number(monthFirst[2]));
      return { from: key, to: key };
    }
  }

  const bare = message.match(/\b(\d{1,2})\s*(?:to|-|–|—)\s*(\d{1,2})\b/);
  if (bare) {
    const fromDay = Number(bare[1]);
    const toDay = Number(bare[2]);
    if (fromDay >= 1 && fromDay <= 31 && toDay >= 1 && toDay <= 31) {
      const month = Number(todayKey.slice(5, 7));
      const day = Number(todayKey.slice(8, 10));
      let y = year;
      let m = month;
      if (fromDay < day) {
        m += 1;
        if (m > 12) {
          m = 1;
          y += 1;
        }
      }
      return { from: iso(y, m, fromDay), to: iso(y, m, toDay) };
    }
  }

  const dur = message.match(/\b(?:for|of)\s+(\d{1,2})\s*days?\b/i);
  if (dur) {
    const n = Math.min(30, Math.max(1, Number(dur[1])));
    const from = addDaysKey(todayKey, 1);
    return { from, to: addDaysKey(from, n - 1) };
  }

  return {};
}

/** Fix common HR chat typos before routing (keeps the path LLM-free / ~1s). */
export function normalizeChat(message: string) {
  return message
    .toLowerCase()
    .replace(/\bto\s+day\b/g, "today")
    .replace(/\bcheckin\b/g, "check in")
    .replace(/\bcheckout\b/g, "check out")
    .replace(/\basbent\b|\babsnt\b|\babset\b|\babsnet\b/g, "absent")
    .replace(/\bemploee\b|\bemplyee\b|\bemploye\b/g, "employee")
    .replace(/\blevae\b|\bleav\b/g, "leave")
    .replace(/\btomorow\b|\btommorow\b|\btomorroww\b/g, "tomorrow")
    .replace(/\battendence\b|\battandance\b|\battenden?ce\b|\battnec\b/g, "attendance")
    .replace(/\bperformnce\b|\bperfomance\b|\bperfromance\b/g, "performance")
    .replace(/\bearnings?\b/g, "earnings")
    .replace(/\bplz\b|\bpls\b/g, "please")
    .replace(/\bare approve\b/g, "are approved")
    .replace(/\bapprove for\b/g, "approved for")
    .replace(/\bapprove d\b/g, "approved")
    .replace(/\baproove\b|\bapprve\b|\baprrove\b/g, "approve")
    .replace(/\bexpence\b|\bexpens\b/g, "expense")
    .replace(/\btravle\b|\btravil\b/g, "travel")
    .replace(/\bregularisation\b|\bregulariztion\b|\bmissedpunch\b/g, "regularization")
    .replace(/\bpay\s+slips?\b/g, "payslip")
    .replace(/\bticktes\b|\bticekt\b|\btickest\b/g, "ticket")
    .replace(/\bprofle\b|\bproflie\b/g, "profile")
    .replace(/\bonbording\b|\bonboardin\b/g, "onboarding")
    .replace(/\brecrutment\b|\brecruitement\b/g, "recruitment")
    .replace(/\baplicants?\b|\baplication\b/g, "applicant")
    .replace(/\bcertficate\b|\bcertificat\b/g, "certificate")
    .replace(/\bsalry\b|\bslary\b|\bsallery\b|\bsalery\b/g, "salary")
    .replace(/\bmuh+a+m+[ae]d\b|\bmohamm[ae]d\b/g, "muhammad")
    .replace(/\bagian\b|\bagainn\b/g, "again")
    .replace(/\blyt\b|\blatee\b/g, "late")
    .replace(/\bpunches\b/g, "punch")
    .replace(/\bpresnet\b|\bpresnt\b|\bprsent\b|\bpresentt\b/g, "present")
    .replace(/\bwhi\b|\bwhoo\b/g, "who")
    .replace(/\bwich\b|\bwhihc\b|\bwhichh\b/g, "which")
    .replace(/\bdetials\b|\bdetial\b|\bdeatils\b/g, "details")
    .replace(/\bsmy\b/g, "my");
}

export function parseApproveReject(message: string): "APPROVED" | "REJECTED" | null {
  const lower = normalizeChat(message);
  if (/\b(reject|deny|decline|nahi manzoor)\b/.test(lower)) return "REJECTED";
  if (/\b(approve|accept|manzoor)\b/.test(lower)) return "APPROVED";
  return null;
}

export function parseTicketStatus(message: string): "RESOLVED" | "CLOSED" | "IN_PROGRESS" | null {
  const lower = normalizeChat(message);
  if (/\b(close|closed)\b/.test(lower)) return "CLOSED";
  if (/\bin progress|reopen\b/.test(lower)) return "IN_PROGRESS";
  if (/\b(resolve|resolved|approve)\b/.test(lower)) return "RESOLVED";
  if (/\breject\b/.test(lower)) return "CLOSED";
  return null;
}

/** Note after because/reason — required for payslip/profile reject. */
export function parseReviewNote(message: string): string {
  const hit = message.match(
    /\b(?:because|reason|note|kyun|kyon|wajah)\s*[:\-–—]?\s+(.+)$/i
  );
  return (hit?.[1] ?? "").trim().replace(/[.\s]+$/, "").slice(0, 1000);
}

export function periodFromMessage(
  message: string,
  todayKey: string
): { from: string; to: string; label: string } | null {
  const lower = normalizeChat(message);
  if (/\bthis\s+month|is\s+mahine\b/.test(lower)) {
    const d = parseLocalDateKey(todayKey);
    return {
      from: iso(d.getFullYear(), d.getMonth() + 1, 1),
      to: todayKey,
      label: "this month",
    };
  }
  if (/\bthis\s+week|is\s+hafte\b/.test(lower)) {
    return {
      from: addDaysKey(todayKey, -6),
      to: todayKey,
      label: "this week",
    };
  }
  if (/\blast\s+month|pichle\s+mahine|previous\s+month\b/.test(lower)) {
    const d = parseLocalDateKey(todayKey);
    const from = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    const to = new Date(d.getFullYear(), d.getMonth(), 0);
    return {
      from: iso(from.getFullYear(), from.getMonth() + 1, 1),
      to: iso(to.getFullYear(), to.getMonth() + 1, to.getDate()),
      label: "last month",
    };
  }
  if (/\blast\s+week|pichle\s+hafte|previous\s+week\b/.test(lower)) {
    return {
      from: addDaysKey(todayKey, -6),
      to: todayKey,
      label: "the last 7 days",
    };
  }
  const parsed = parseDateRange(message, todayKey);
  if (parsed.from && parsed.to) {
    return { from: parsed.from, to: parsed.to, label: `${parsed.from} to ${parsed.to}` };
  }
  return null;
}

const MONTH_LABEL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Payroll month/year from chat. Defaults to this calendar month. */
export function parsePayrollPeriod(
  message: string,
  todayKey: string,
  forced?: { month: number; year: number }
): { month: number; year: number; label: string } {
  const labelOf = (month: number, year: number) =>
    `${MONTH_LABEL[month - 1] ?? `Month ${month}`} ${year}`;
  if (forced?.month && forced?.year) {
    return {
      month: forced.month,
      year: forced.year,
      label: labelOf(forced.month, forced.year),
    };
  }
  const y = Number(todayKey.slice(0, 4));
  const m = Number(todayKey.slice(5, 7));
  const lower = normalizeChat(message);
  if (/\blast\s+month|pichle\s+mahine|previous\s+month\b/.test(lower)) {
    const d = new Date(y, m - 2, 1);
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    return { month, year, label: labelOf(month, year) };
  }
  const named = lower.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b(?:\s+(\d{4}))?/
  );
  if (named) {
    const month = MONTHS[named[1]];
    const year = named[2] ? Number(named[2]) : y;
    if (month) return { month, year, label: labelOf(month, year) };
  }
  return { month: m, year: y, label: labelOf(m, y) };
}

export function parseAttendanceStatus(message: string): string | null {
  const lower = normalizeChat(message);
  if (/\babsent|ghair hazir|ghaib\b/.test(lower)) return "ABSENT";
  if (/\bwfh|work from home|remote\b/.test(lower)) return "WORK_FROM_HOME";
  if (/\bhalf[ -]?day\b/.test(lower)) return "HALF_DAY";
  if (/\blate\b/.test(lower)) return "LATE";
  if (/\bpresent|hazir\b/.test(lower)) return "PRESENT";
  return null;
}

const STOP = new Set([
  "mark",
  "as",
  "aaj",
  "today",
  "tomorrow",
  "kal",
  "please",
  "kar",
  "do",
  "ko",
  "the",
  "employee",
  "absent",
  "present",
  "late",
  "find",
  "search",
  "who",
  "is",
  "named",
  "name",
  "attendance",
  "leave",
  "for",
  "any",
  "which",
  "last",
  "week",
  "month",
  "day",
  "approve",
  "reject",
  "deny",
  "decline",
  "accept",
  "manzoor",
  "expense",
  "claim",
  "travel",
  "trip",
  "request",
  "requests",
  "pending",
  "inbox",
  "missed",
  "punch",
  "punches",
  "fix",
  "regularization",
  "regularisation",
  "ticket",
  "tickets",
  "payslip",
  "slip",
  "profile",
  "close",
  "closed",
  "resolve",
  "resolved",
  "helpdesk",
  "remaining",
  "balance",
  "annual",
  "casual",
  "sick",
  "because",
  "reason",
  "note",
  "my",
  "meri",
  "assign",
  "assigned",
  "give",
  "task",
  "tasks",
  "due",
  "priority",
  "urgent",
  "high",
  "low",
  "medium",
  "critical",
  "payroll",
  "salary",
  "paid",
  "run",
  "process",
  "generate",
  "overtime",
  "letter",
  "letters",
  "certificate",
  "cert",
  "noc",
  "alert",
  "announce",
  "announcement",
  "onboarding",
  "recruitment",
  "applicant",
  "applicants",
  "application",
  "applications",
  "report",
  "reports",
  "job",
  "jobs",
  "issue",
  "send",
  "message",
  "messages",
  "msg",
  "community",
  "group",
  "channel",
  "enroll",
  "course",
  "official",
  "tell",
  "kaho",
  "dm",
  "post",
  "chat",
  "experience",
  "holiday",
  "eid",
  "snapshot",
  "workforce",
  "open",
  "hiring",
  "add",
  "create",
  "hire",
  "intern",
  "email",
  "department",
  "dept",
  "position",
  "title",
  "designation",
  "deactivate",
  "activate",
  "inactive",
  "password",
  "reset",
  "change",
  "update",
  "history",
  "staff",
  "to",
  "in",
  "move",
  "as",
  "start",
  "applicant",
  "candidate",
  "interview",
  "screening",
  "offer",
  "hired",
  "review",
  "performance",
  "training",
  "course",
  "exit",
  "separation",
  "manpower",
  "headcount",
  "stage",
  "bulk",
  "holidays",
  "biometric",
  "device",
  "physical",
  "everyone",
  "all",
  "did",
  "on",
  "gate",
  "unmatched",
  "types",
  "this",
  "that",
  "these",
  "those",
  "emp",
]);

/** EMP-020, ADM-001, emp 020 — prefer code when HR pastes the disambiguation line. */
export function parseEmpCode(message: string): string {
  const hit = message.match(/\b([A-Za-z]{2,5})[-–—.\s]*(\d{2,6})\b/);
  if (!hit) return "";
  return `${hit[1].toUpperCase()}-${hit[2]}`;
}

export function parsePersonQuery(message: string): string {
  const code = parseEmpCode(message);
  if (code) return code;
  const cleaned = normalizeChat(message)
    .replace(/['"]/g, " ")
    .replace(/[^a-z0-9.\s]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ""))
    .filter((w) => w.length > 1 && !STOP.has(w.toLowerCase()) && MONTHS[w.toLowerCase()] == null);
  return cleaned.slice(0, 4).join(" ").trim();
}

export function parseTaskPriority(message: string): string {
  const lower = normalizeChat(message);
  if (/\b(critical|urgent)\b/.test(lower)) return "CRITICAL";
  if (/\bhigh\b/.test(lower)) return "HIGH";
  if (/\blow\b/.test(lower)) return "LOW";
  return "MEDIUM";
}

/** Split “Assign Ali a task: submit KYC” into name + title. */
export function parseAssignTask(message: string): { name: string; title: string } {
  const raw = message.trim();
  let title = "";
  let nameSource = raw;

  const colon = raw.match(/^(.+?)[:\-–—]\s*(.+)$/);
  if (colon) {
    nameSource = colon[1];
    title = colon[2].trim();
  } else {
    const assignTo = raw.match(/\bassign\s+(.+?)\s+to\s+(.+)$/i);
    if (assignTo) {
      nameSource = assignTo[1];
      title = assignTo[2].trim();
    } else {
      const afterTask = raw.match(
        /\b(?:a\s+)?task(?:\s+(?:to|for))?\s+(.+)$/i
      );
      if (afterTask) {
        nameSource = raw.slice(0, afterTask.index);
        title = afterTask[1].trim();
      }
    }
  }

  title = title
    .replace(/\b(by|due|priority|high|low|medium|critical|urgent)\b.*$/i, "")
    .trim()
    .slice(0, 200);
  return { name: parsePersonQuery(nameSource), title };
}

export function parseEmail(message: string): string {
  const hit = message.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return (hit?.[0] ?? "").trim().toLowerCase();
}

export function parseEmploymentType(message: string): string {
  const m = normalizeChat(message);
  if (/\bintern\b/.test(m)) return "INTERN";
  if (/\bpart[-\s]?time\b/.test(m)) return "PART_TIME";
  if (/\bcontract\b/.test(m)) return "CONTRACT";
  return "FULL_TIME";
}

export function parseSalaryAmount(message: string): number | null {
  const k = message.match(/\b(?:salary|pay)\s*(?:is|to|:)?\s*(\d+(?:\.\d+)?)\s*k\b/i);
  if (k) return Math.round(Number(k[1]) * 1000);
  const n = message.match(
    /\b(?:salary|pay|basic)\s*(?:is|to|:)?\s*(\d[\d,]*)\b/i
  );
  if (n) return Number(n[1].replace(/,/g, ""));
  return null;
}

/** “Add intern Sara Khan in Sales, email sara@co.com” */
export function parseCreateEmployee(message: string): {
  firstName: string;
  lastName: string;
  email: string;
  departmentHint: string;
  positionHint: string;
  employmentType: string;
  salary: number | null;
} {
  const email = parseEmail(message);
  const salary = parseSalaryAmount(message);
  const deptHit = message.match(
    /\bin\s+([^,]+?)(?=\s+(?:email|salary|pay|as)\b|,|$)/i
  );
  const asHit = message.match(
    /\bas\s+([^,]+?)(?=\s+(?:in|email|salary|pay)\b|,|$)/i
  );
  const rest = message
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ")
    .replace(/\b(?:salary|pay|basic)\s*(?:is|to|:)?\s*\d[\d,]*(?:\s*k)?\b/gi, " ")
    .replace(/\bin\s+[^,]+/gi, " ")
    .replace(/\bas\s+[^,]+/gi, " ");
  const tokens = rest
    .replace(/[^a-zA-Z.\s]/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        w.length > 1 &&
        ![
          "add",
          "create",
          "hire",
          "new",
          "please",
          "an",
          "the",
          "employee",
          "intern",
          "staff",
          "member",
          "login",
        ].includes(w.toLowerCase())
    );
  return {
    firstName: tokens[0] ?? "",
    lastName: tokens.slice(1).join(" ").trim(),
    email,
    departmentHint: (deptHit?.[1] ?? "").replace(/\b(the|department|dept)\b/gi, " ").trim(),
    positionHint: (asHit?.[1] ?? "").trim(),
    employmentType: parseEmploymentType(message),
    salary,
  };
}

/** “Change Ali department to HR” / “Set Ali salary to 80000” */
export function parseEditEmployee(message: string): {
  name: string;
  departmentHint: string;
  positionHint: string;
  salary: number | null;
} {
  const salary = parseSalaryAmount(message);
  const deptHit =
    message.match(
      /\b(?:department|dept)\s+(?:to|as)?\s+(.+)$/i
    ) ||
    message.match(/\bto\s+(.+?)\s+department\b/i) ||
    (/\bmove\b/i.test(message) && !/\b(interview|stage)\b/i.test(message)
      ? message.match(/\bto\s+(.+)$/i)
      : null);
  const posHit = message.match(
    /\b(?:position|title|designation)\s+(?:to|as)?\s+(.+)$/i
  );
  const cleanHint = (s: string) =>
    s
      .replace(/\b(please|salary|email|to)\b.*$/i, "")
      .replace(/[.,].*$/, "")
      .trim()
      .slice(0, 60);
  return {
    name: parsePersonQuery(message),
    departmentHint: deptHit ? cleanHint(deptHit[1]) : "",
    positionHint: posHit ? cleanHint(posHit[1]) : "",
    salary,
  };
}

export function parseApplicantStage(message: string): string | null {
  const m = normalizeChat(message);
  if (/\b(reject|rejected)\b/.test(m)) return "REJECTED";
  if (/\b(hired|hire)\b/.test(m)) return "HIRED";
  if (/\boffer\b/.test(m)) return "OFFER";
  if (/\btechnical\b/.test(m)) return "TECHNICAL";
  if (/\binterview\b/.test(m)) return "INTERVIEW";
  if (/\b(screen|screening)\b/.test(m)) return "SCREENING";
  if (/\bnew\b/.test(m)) return "NEW";
  return null;
}

/** “Start Q3 review” → period + type. */
export function parseReviewPeriod(
  message: string,
  todayKey: string
): { period: string; type: string } {
  const y = Number(todayKey.slice(0, 4));
  const month = Number(todayKey.slice(5, 7));
  const lower = normalizeChat(message);
  const yearHit = lower.match(/\b(20\d{2})\b/);
  const year = yearHit ? Number(yearHit[1]) : y;
  if (/\bannual|yearly\b/.test(lower)) {
    return { period: `Annual-${year}`, type: "ANNUAL" };
  }
  if (/\bprobation\b/.test(lower)) {
    return { period: `Probation-${year}`, type: "PROBATION" };
  }
  const q = lower.match(/\bq([1-4])\b/);
  if (q) {
    return { period: `Q${q[1]}-${year}`, type: "QUARTERLY" };
  }
  const quarter = Math.floor((month - 1) / 3) + 1;
  return { period: `Q${quarter}-${year}`, type: "QUARTERLY" };
}

export function parseSeparationType(message: string): string {
  const m = normalizeChat(message);
  if (/\b(terminat|fired|dismiss)\b/.test(m)) return "TERMINATION";
  if (/\b(end of contract|contract end)\b/.test(m)) return "END_OF_CONTRACT";
  return "RESIGNATION";
}
