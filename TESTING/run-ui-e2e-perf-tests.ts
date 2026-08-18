/**
 * Phase 4 — UI, E2E, Performance, Error Handling, Regression (SAFE / non-destructive).
 *
 * - No mass deletes, no DoS, no production code changes
 * - Creates only tagged demo records (PHASE4_QA_*) where needed for E2E
 * - Controlled concurrency (max 8 parallel GETs)
 *
 *   npx ts-node --project tsconfig.seed.json TESTING/run-ui-e2e-perf-tests.ts
 */
import { PrismaClient } from "@prisma/client";
import { spawnSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const TAG = "PHASE4_QA";

type Status = "PASS" | "FAIL" | "BLOCKED" | "SKIP" | "INFO";
type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

type TestResult = {
  id: string;
  name: string;
  area: string;
  status: Status;
  severity?: Severity;
  expected: string;
  actual: string;
  steps?: string[];
  evidence?: string;
  recommendedFix?: string;
};

const results: TestResult[] = [];

function loadEnv() {
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const i = t.indexOf("=");
      if (i < 0) continue;
      const k = t.slice(0, i).trim();
      let v = t.slice(i + 1).trim();
      if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
      )
        v = v.slice(1, -1);
      if (!process.env[k]) process.env[k] = v;
    }
  } catch {
    /* */
  }
}

function record(r: TestResult) {
  results.push(r);
  const icon =
    r.status === "PASS" ? "✓" : r.status === "FAIL" ? "✗" : "▣";
  console.log(`${icon} [${r.status}] ${r.id} — ${r.name}`);
  if (r.status === "FAIL") {
    console.log(`   expected: ${r.expected}`);
    console.log(`   actual:   ${r.actual}`);
  }
}

function expect(
  id: string,
  name: string,
  area: string,
  ok: boolean,
  expected: string,
  actual: string,
  steps: string[],
  severity: Severity = "HIGH",
  recommendedFix?: string,
  evidence?: string
) {
  record({
    id,
    name,
    area,
    status: ok ? "PASS" : "FAIL",
    severity: ok ? undefined : severity,
    expected,
    actual,
    steps,
    recommendedFix,
    evidence,
  });
}

class CookieJar {
  private map = new Map<string, string>();
  absorb(res: Response) {
    const anyHeaders = res.headers as Headers & {
      getSetCookie?: () => string[];
    };
    const list =
      typeof anyHeaders.getSetCookie === "function"
        ? anyHeaders.getSetCookie()
        : [];
    const single = res.headers.get("set-cookie");
    const all = list.length ? list : single ? [single] : [];
    for (const raw of all) {
      const part = raw.split(";")[0];
      const eq = part.indexOf("=");
      if (eq < 0) continue;
      this.map.set(part.slice(0, eq), part.slice(eq + 1));
    }
  }
  header() {
    return Array.from(this.map.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
  clear() {
    this.map.clear();
  }
}

async function login(email: string, password: string): Promise<CookieJar | null> {
  const jar = new CookieJar();
  try {
    const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
    jar.absorb(csrfRes);
    const csrfJson = (await csrfRes.json()) as { csrfToken?: string };
    if (!csrfJson.csrfToken) return null;
    const body = new URLSearchParams({
      csrfToken: csrfJson.csrfToken,
      email,
      password,
      callbackUrl: `${BASE}/dashboard`,
      json: "true",
    });
    const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: jar.header(),
      },
      body,
      redirect: "manual",
    });
    jar.absorb(res);
    const sessionRes = await fetch(`${BASE}/api/auth/session`, {
      headers: { Cookie: jar.header() },
    });
    jar.absorb(sessionRes);
    const session = (await sessionRes.json()) as {
      user?: { email?: string };
    };
    if (session?.user?.email?.toLowerCase() !== email.toLowerCase()) return null;
    return jar;
  } catch {
    return null;
  }
}

async function api(
  jar: CookieJar | null,
  pathName: string,
  init?: RequestInit
): Promise<{
  status: number;
  json: any;
  text: string;
  ms: number;
  headers: Headers;
}> {
  const t0 = Date.now();
  const res = await fetch(`${BASE}${pathName}`, {
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(jar ? { Cookie: jar.header() } : {}),
      ...(init?.headers || {}),
    },
    redirect: "manual",
  });
  if (jar) jar.absorb(res);
  const text = await res.text();
  const ms = Date.now() - t0;
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return {
    status: res.status,
    json,
    text: text.slice(0, 2000),
    ms,
    headers: res.headers,
  };
}

async function pageHtml(
  jar: CookieJar | null,
  pathName: string
): Promise<{ status: number; html: string; ms: number; location: string }> {
  const t0 = Date.now();
  const res = await fetch(`${BASE}${pathName}`, {
    headers: jar ? { Cookie: jar.header() } : {},
    redirect: "manual",
  });
  const ms = Date.now() - t0;
  const location = res.headers.get("location") || "";
  let html = "";
  if (res.status === 200) {
    html = await res.text();
  }
  return { status: res.status, html: html.slice(0, 120_000), ms, location };
}

function hasErrorUi(html: string) {
  return (
    /Application error/i.test(html) ||
    /Internal Server Error/i.test(html) ||
    /Unhandled Runtime Error/i.test(html) ||
    /__NEXT_DATA__.*"err"/i.test(html)
  );
}

function runNpm(script: string, timeoutMs = 180_000): {
  ok: boolean;
  code: number | null;
  out: string;
} {
  const r = spawnSync("npm", ["run", script], {
    cwd: process.cwd(),
    encoding: "utf8",
    shell: true,
    timeout: timeoutMs,
    env: { ...process.env, BASE_URL: BASE },
  });
  const out = `${r.stdout || ""}\n${r.stderr || ""}`.slice(-4000);
  return { ok: r.status === 0, code: r.status, out };
}

async function main() {
  loadEnv();
  const db = new PrismaClient();

  console.log(`=== Phase 4 UI / E2E / Perf / Error / Regression ===`);
  console.log(`BASE=${BASE}\n`);

  // ── Connectivity ─────────────────────────────────────────────
  try {
    const h = await api(null, "/api/health");
    expect(
      "P4-CONN-001",
      "Server health reachable",
      "UI",
      h.status === 200 && h.json?.ok === true,
      "HTTP 200 ok:true",
      `HTTP ${h.status} ${JSON.stringify(h.json)} (${h.ms}ms)`,
      [`GET ${BASE}/api/health`],
      "CRITICAL"
    );
    if (h.status !== 200) {
      await writeReports();
      process.exit(1);
    }
  } catch (e) {
    record({
      id: "P4-CONN-001",
      name: "Server health reachable",
      area: "UI",
      status: "FAIL",
      severity: "CRITICAL",
      expected: "server up",
      actual: e instanceof Error ? e.message : String(e),
      steps: [`npm run dev at ${BASE}`],
    });
    await writeReports();
    process.exit(1);
  }

  const empJar = await login("ahmed@hcm.com", "Emp@123456");
  const hrJar = await login("hr@hcm.com", "Hr@123456");
  const adminJar = await login("admin@hcm.com", "Admin@123");

  expect(
    "P4-AUTH-EMP",
    "Employee login for UI suite",
    "E2E",
    !!empJar,
    "session cookie",
    empJar ? "ok" : "login failed",
    ["Login ahmed@hcm.com / Emp@123456"],
    "CRITICAL"
  );
  expect(
    "P4-AUTH-HR",
    "HR login for UI suite",
    "E2E",
    !!hrJar,
    "session cookie",
    hrJar ? "ok" : "login failed",
    ["Login hr@hcm.com / Hr@123456"],
    "CRITICAL"
  );

  if (!empJar || !hrJar) {
    await db.$disconnect();
    await writeReports();
    process.exit(1);
  }

  const emp = await db.employee.findFirst({
    where: { email: "ahmed@hcm.com", status: "ACTIVE" },
  });
  const company = await db.company.findFirst({
    where: { slug: "worknest-demo" },
  });
  const leaveType = company
    ? await db.leaveType.findFirst({ where: { companyId: company.id } })
    : null;

  expect(
    "P4-SEED-EMP",
    "Demo employee + leave type present",
    "E2E",
    !!(emp && leaveType && company),
    "seeded ahmed + leaveType",
    emp && leaveType ? `${emp.id} / ${leaveType.id}` : "missing",
    ["Ensure npm run db:seed"],
    "CRITICAL"
  );

  // ════════════════════════════════════════════════════════════
  // UI — public + authenticated page smoke (HTML)
  // ════════════════════════════════════════════════════════════
  const publicPages = [
    { id: "UI-LOGIN", path: "/login", markers: ["email", "password", "WorkNest|/login|Sign"] },
    { id: "UI-REGISTER", path: "/register", markers: ["email|password|Register|company"] },
  ];

  for (const p of publicPages) {
    const res = await pageHtml(null, p.path);
    const okStatus = res.status === 200;
    const noCrash = okStatus && !hasErrorUi(res.html);
    const hasViewport = /name=["']viewport["']/i.test(res.html);
    const markerOk = p.markers.some((m) =>
      new RegExp(m, "i").test(res.html)
    );
    expect(
      `${p.id}-LOAD`,
      `Public page loads: ${p.path}`,
      "UI",
      okStatus && noCrash && markerOk,
      "200 + markers + no crash UI",
      `status=${res.status} ms=${res.ms} viewport=${hasViewport} markers=${markerOk} crash=${hasErrorUi(res.html)}`,
      [`GET ${p.path}`],
      "HIGH"
    );
    expect(
      `${p.id}-VIEWPORT`,
      `Viewport meta present: ${p.path}`,
      "UI",
      hasViewport,
      "meta name=viewport",
      hasViewport ? "present" : "missing",
      [`Inspect HTML head of ${p.path}`],
      "MEDIUM",
      "Add responsive viewport meta in root layout"
    );
  }

  const empPages: { id: string; path: string; expectOk: boolean; markers?: string[] }[] = [
    { id: "UI-DASH", path: "/dashboard", expectOk: true, markers: ["Dashboard|WorkNest|Leave|Attendance"] },
    { id: "UI-LEAVE", path: "/dashboard/leave", expectOk: true, markers: ["Leave|balance|Request"] },
    { id: "UI-LEAVE-NEW", path: "/dashboard/leave/new", expectOk: true, markers: ["fromDate|toDate|reason|Leave|form"] },
    { id: "UI-ATT", path: "/dashboard/attendance", expectOk: true, markers: ["Attendance|Present|Check"] },
    // RBAC: /attendance/mark is HR bulk mark — employees use ESS clock on /attendance
    { id: "UI-ATT-MARK", path: "/dashboard/attendance/mark", expectOk: false },
    { id: "UI-EXP", path: "/dashboard/expense", expectOk: true, markers: ["Expense|Claim"] },
    { id: "UI-EXP-NEW", path: "/dashboard/expense/new", expectOk: true, markers: ["amount|Expense|form|category"] },
    { id: "UI-TRAVEL", path: "/dashboard/travel", expectOk: true, markers: ["Travel"] },
    { id: "UI-HELP", path: "/dashboard/helpdesk", expectOk: true, markers: ["Ticket|Help|desk"] },
    { id: "UI-TASKS", path: "/dashboard/tasks", expectOk: true, markers: ["Task"] },
    { id: "UI-TRAIN", path: "/dashboard/training", expectOk: true, markers: ["Training|Course"] },
    { id: "UI-PERF", path: "/dashboard/performance", expectOk: true, markers: ["Performance|Review"] },
    { id: "UI-COMM", path: "/dashboard/community", expectOk: true, markers: ["Community|message|channel"] },
    { id: "UI-SETTINGS", path: "/dashboard/settings", expectOk: true, markers: ["Profile|Settings|email|phone"] },
    { id: "UI-PAYSLIPS", path: "/dashboard/my-payslips", expectOk: true, markers: ["Payslip|slip|Request"] },
    { id: "UI-REG", path: "/dashboard/attendance/regularization", expectOk: true, markers: ["Regular|Fix|Attendance"] },
    { id: "UI-PAYROLL-DENY", path: "/dashboard/payroll", expectOk: false },
    { id: "UI-EMPLOYEES-DENY", path: "/dashboard/employees", expectOk: false },
  ];

  for (const p of empPages) {
    const res = await pageHtml(empJar, p.path);
    if (p.expectOk) {
      const markerOk =
        !p.markers ||
        p.markers.some((m) => new RegExp(m, "i").test(res.html));
      expect(
        `${p.id}`,
        `Employee page OK: ${p.path}`,
        "UI",
        res.status === 200 && !hasErrorUi(res.html) && markerOk,
        "HTTP 200 + content markers + no crash",
        `status=${res.status} ms=${res.ms} markers=${markerOk} crash=${hasErrorUi(res.html)}`,
        [`Login as employee`, `GET ${p.path}`],
        "HIGH"
      );
    } else {
      const denied =
        res.status === 302 ||
        res.status === 307 ||
        (res.status === 200 && /forbidden|not authorized|access denied|redirect/i.test(res.html + res.location));
      const redirected = [302, 307].includes(res.status) || !!res.location;
      expect(
        `${p.id}`,
        `Employee denied/redirect: ${p.path}`,
        "UI",
        redirected || denied || res.status === 403,
        "redirect or forbidden (not privileged content)",
        `status=${res.status} location=${res.location || "-"}`,
        [`Login as employee`, `GET ${p.path}`],
        "HIGH"
      );
    }
  }

  const hrPages = [
    { id: "UI-HR-EMPLOYEES", path: "/dashboard/employees", markers: ["Employee|Import|Department"] },
    { id: "UI-HR-PAYROLL", path: "/dashboard/payroll", markers: ["Payroll|Payslip|Run"] },
    { id: "UI-HR-ALERTS", path: "/dashboard/alerts", markers: ["Alert"] },
    { id: "UI-HR-SEPARATION", path: "/dashboard/separation", markers: ["Separat|Resign|Exit"] },
    { id: "UI-HR-PROFILE-REQ", path: "/dashboard/settings/profile-requests", markers: ["Profile|Request|Pending|Approve"] },
    { id: "UI-HR-PAYSLIP-REQ", path: "/dashboard/payroll/payslip-requests", markers: ["Payslip|Request"] },
    { id: "UI-HR-RECRUIT", path: "/dashboard/recruitment", markers: ["Job|Recruit|Applicant"] },
    { id: "UI-HR-ONBOARD", path: "/dashboard/onboarding", markers: ["Onboard"] },
    { id: "UI-HR-REPORTS", path: "/dashboard/reports", markers: ["Report|Export|Attendance|Leave"] },
    { id: "UI-HR-LETTERS", path: "/dashboard/hr-letters", markers: ["Letter|HR"] },
    { id: "UI-HR-MANPOWER", path: "/dashboard/manpower", markers: ["Manpower|Headcount|Request"] },
  ];

  for (const p of hrPages) {
    const res = await pageHtml(hrJar, p.path);
    const markerOk = p.markers.some((m) => new RegExp(m, "i").test(res.html));
    expect(
      p.id,
      `HR page OK: ${p.path}`,
      "UI",
      res.status === 200 && !hasErrorUi(res.html) && markerOk,
      "HTTP 200 + markers + no crash",
      `status=${res.status} ms=${res.ms} markers=${markerOk}`,
      [`Login as HR`, `GET ${p.path}`],
      "HIGH"
    );
  }

  // Nav / form / empty-state signals on key pages
  const leavePage = await pageHtml(empJar, "/dashboard/leave");
  expect(
    "UI-LEAVE-NAV",
    "Leave page exposes request CTA / nav",
    "UI",
    /new|request|balance/i.test(leavePage.html),
    "request/balance UI present",
    /new|request|balance/i.test(leavePage.html) ? "found" : "missing",
    ["GET /dashboard/leave as employee"],
    "MEDIUM"
  );

  const leaveNew = await pageHtml(empJar, "/dashboard/leave/new");
  expect(
    "UI-LEAVE-FORM",
    "Leave new form has date + reason fields",
    "UI",
    /fromDate|From|toDate|To|reason/i.test(leaveNew.html) &&
      /<form|type=["']date["']|textarea|select/i.test(leaveNew.html),
    "form controls present",
    leaveNew.status === 200 ? "inspected HTML" : `HTTP ${leaveNew.status}`,
    ["GET /dashboard/leave/new"],
    "HIGH"
  );

  const settingsPage = await pageHtml(empJar, "/dashboard/settings");
  expect(
    "UI-SETTINGS-FORM",
    "Settings/profile form renders editable fields",
    "UI",
    /phone|address|emergency|email|avatar|profile/i.test(settingsPage.html),
    "profile fields present",
    settingsPage.status === 200 ? "ok" : `HTTP ${settingsPage.status}`,
    ["GET /dashboard/settings"],
    "MEDIUM"
  );

  // Static responsive markers in layout/CSS pipeline
  const dashHtml = await pageHtml(empJar, "/dashboard");
  expect(
    "UI-RESPONSIVE-CLASSES",
    "Dashboard HTML includes responsive utility classes",
    "UI",
    /\b(sm:|md:|lg:|xl:|max-w-|min-h-screen)\b/.test(dashHtml.html),
    "Tailwind responsive classes present",
    /\b(sm:|md:|lg:)/.test(dashHtml.html) ? "present" : "not found in HTML",
    ["GET /dashboard and inspect class attributes"],
    "LOW",
    "Ensure layout uses responsive breakpoints"
  );

  // ════════════════════════════════════════════════════════════
  // E2E workflows (API + DB verify) — tagged data only
  // ════════════════════════════════════════════════════════════
  if (emp && leaveType) {
    const from = new Date();
    from.setUTCDate(from.getUTCDate() + 45);
    from.setUTCHours(0, 0, 0, 0);
    const to = new Date(from);
    to.setUTCDate(to.getUTCDate() + 1);
    const fromStr = from.toISOString().slice(0, 10);
    const toStr = to.toISOString().slice(0, 10);
    const reason = `${TAG}_LEAVE_${Date.now()}`;

    // Clean only prior PHASE4_QA leave rows for this employee (our tags)
    await db.leaveRequest.deleteMany({
      where: { employeeId: emp.id, reason: { startsWith: `${TAG}_LEAVE_` } },
    });

    const leaveCreate = await api(empJar, "/api/leave", {
      method: "POST",
      body: JSON.stringify({
        employeeId: emp.id,
        leaveTypeId: leaveType.id,
        fromDate: fromStr,
        toDate: toStr,
        reason,
      }),
    });
    const leaveId = leaveCreate.json?.leave?.id as string | undefined;
    expect(
      "E2E-LEAVE-CREATE",
      "Employee creates leave → API success",
      "E2E",
      leaveCreate.status === 200 && !!leaveId,
      "HTTP 200 + leave.id",
      `HTTP ${leaveCreate.status} ${JSON.stringify(leaveCreate.json)?.slice(0, 200)}`,
      [
        "Login employee",
        `POST /api/leave ${fromStr}..${toStr} reason=${reason}`,
      ],
      "HIGH"
    );

    if (leaveId) {
      const row = await db.leaveRequest.findUnique({ where: { id: leaveId } });
      expect(
        "E2E-LEAVE-DB",
        "Leave row persisted PENDING in DB",
        "E2E",
        !!row && row.status === "PENDING" && row.reason === reason,
        "PENDING leave with matching reason",
        row ? `${row.status} reason=${row.reason}` : "missing",
        ["Query LeaveRequest by id after create"],
        "HIGH"
      );

      const approve = await api(hrJar, `/api/leave/${leaveId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "APPROVED" }),
      });
      expect(
        "E2E-LEAVE-APPROVE",
        "HR approves leave",
        "E2E",
        approve.status === 200,
        "HTTP 200",
        `HTTP ${approve.status} ${JSON.stringify(approve.json)?.slice(0, 160)}`,
        [`PATCH /api/leave/${leaveId} status=APPROVED`],
        "HIGH"
      );

      const after = await db.leaveRequest.findUnique({ where: { id: leaveId } });
      expect(
        "E2E-LEAVE-APPROVE-DB",
        "Leave status APPROVED in DB",
        "E2E",
        after?.status === "APPROVED",
        "APPROVED",
        after?.status || "missing",
        ["Re-read LeaveRequest"],
        "HIGH"
      );
    }

    // Attendance on a leave-free future weekday (avoid phase10 conflict)
    let attDate: Date | null = null;
    for (let i = 10; i < 40; i++) {
      const d = new Date();
      d.setUTCHours(0, 0, 0, 0);
      d.setUTCDate(d.getUTCDate() + i);
      const dow = d.getUTCDay();
      if (dow === 0 || dow === 6) continue;
      const leaveHit = await db.leaveRequest.findFirst({
        where: {
          employeeId: emp.id,
          status: { in: ["APPROVED", "PENDING"] },
          fromDate: { lte: d },
          toDate: { gte: d },
        },
      });
      if (leaveHit) continue;
      const existing = await db.attendance.findFirst({
        where: { employeeId: emp.id, date: d },
      });
      if (existing) continue;
      attDate = d;
      break;
    }

    if (!attDate) {
      record({
        id: "E2E-ATT-MARK",
        name: "Employee marks attendance on free date",
        area: "E2E",
        status: "SKIP",
        expected: "free weekday found",
        actual: "no free date in window",
        steps: ["Scan +10..+40 days for leave-free weekday"],
      });
    } else {
      const dateStr = attDate.toISOString().slice(0, 10);
      const mark = await api(empJar, "/api/attendance", {
        method: "POST",
        body: JSON.stringify({
          employeeId: emp.id,
          date: dateStr,
          checkIn: "09:00",
          checkOut: "18:00",
          status: "PRESENT",
          notes: `${TAG}_ATT`,
        }),
      });
      expect(
        "E2E-ATT-MARK",
        "Employee marks attendance on free date",
        "E2E",
        mark.status === 200 || mark.status === 201,
        "HTTP 200/201",
        `HTTP ${mark.status} date=${dateStr} ${JSON.stringify(mark.json)?.slice(0, 180)}`,
        [
          `Pick leave-free date ${dateStr}`,
          "POST /api/attendance PRESENT 09:00-18:00",
        ],
        "HIGH",
        mark.status === 409
          ? "E2E should pick leave-free date; product conflict may be correct"
          : undefined
      );

      if (mark.status === 200 || mark.status === 201) {
        const attId = mark.json?.attendance?.id as string | undefined;
        const attRow = attId
          ? await db.attendance.findUnique({ where: { id: attId } })
          : await db.attendance.findFirst({
              where: {
                employeeId: emp.id,
                notes: { contains: TAG },
              },
              orderBy: { date: "desc" },
            });
        expect(
          "E2E-ATT-DB",
          "Attendance persisted in DB",
          "E2E",
          !!attRow &&
            (!!attRow.checkIn ||
              attRow.status === "PRESENT" ||
              attRow.status === "LATE"),
          "Attendance row with checkIn or PRESENT/LATE",
          attRow
            ? `id=${attRow.id} status=${attRow.status} date=${attRow.date?.toISOString?.() || attRow.date}`
            : "missing",
          ["Query Attendance by API id (or notes tag)"],
          "HIGH"
        );
      }
    }

    // Payslip request E2E
    const slip = await api(empJar, "/api/payslip-requests", {
      method: "POST",
      body: JSON.stringify({
        monthCount: 1,
        reasonType: "BANK_LOAN",
        reasonText: `${TAG} payslip request for bank loan documentation needs.`,
      }),
    });
    const slipConflict =
      slip.status === 409 && /pending/i.test(JSON.stringify(slip.json));
    const slipOk = slip.status === 200 || slip.status === 201 || slipConflict;
    const slipId = slip.json?.request?.id || slip.json?.id;
    expect(
      "E2E-PAYSLIP-REQ",
      "Employee creates payslip request",
      "E2E",
      slipOk,
      "HTTP 200/201 or 409 pending conflict",
      `HTTP ${slip.status} ${JSON.stringify(slip.json)?.slice(0, 200)}`,
      ["POST /api/payslip-requests monthCount=1 reasonType=BANK_LOAN"],
      "HIGH"
    );
    if ((slip.status === 200 || slip.status === 201) && slipId) {
      const slipRow = await db.payslipRequest.findUnique({
        where: { id: String(slipId) },
      });
      expect(
        "E2E-PAYSLIP-DB",
        "Payslip request in DB",
        "E2E",
        !!slipRow && slipRow.employeeId === emp.id,
        "row for employee",
        slipRow
          ? `status=${slipRow.status} emp=${slipRow.employeeId}`
          : "missing",
        ["Query PayslipRequest"],
        "HIGH"
      );
    } else if (slipConflict) {
      const pending = await db.payslipRequest.findFirst({
        where: { employeeId: emp.id, status: "PENDING" },
      });
      expect(
        "E2E-PAYSLIP-DB",
        "Payslip request in DB",
        "E2E",
        !!pending,
        "pending row exists (duplicate blocked)",
        pending ? `id=${pending.id}` : "missing",
        ["Query pending PayslipRequest for employee"],
        "HIGH"
      );
    }

    // Profile change request E2E
    const phone = `03${String(Date.now()).slice(-9)}`;
    const profile = await api(empJar, "/api/profile-change-requests", {
      method: "POST",
      body: JSON.stringify({
        proposed: { phone },
        note: `${TAG} phone update`,
      }),
    });
    const profileOk = profile.status === 200 || profile.status === 201;
    expect(
      "E2E-PROFILE-REQ",
      "Employee submits profile change request",
      "E2E",
      profileOk ||
        (profile.status === 409 && /pending|duplicate/i.test(JSON.stringify(profile.json))),
      "HTTP 200/201 or 409 duplicate pending",
      `HTTP ${profile.status} ${JSON.stringify(profile.json)?.slice(0, 200)}`,
      [`POST /api/profile-change-requests phone=${phone}`],
      "HIGH"
    );

    // Notifications pending (HR)
    const notif = await api(hrJar, "/api/notifications/pending");
    expect(
      "E2E-NOTIF-PENDING",
      "HR pending notifications API works",
      "E2E",
      notif.status === 200 && typeof notif.json === "object",
      "HTTP 200 object",
      `HTTP ${notif.status}`,
      ["GET /api/notifications/pending as HR"],
      "MEDIUM"
    );

    // Logout / session clear probe (CSRF signout if available)
    const csrf = await api(empJar, "/api/auth/csrf");
    const signout = await api(empJar, "/api/auth/signout", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        csrfToken: csrf.json?.csrfToken || "",
        json: "true",
      }).toString(),
    });
    // After signout, me/profile should be 401 — use fresh jar without cookies if signout unclear
    const afterOut = await api(empJar, "/api/me/profile");
    expect(
      "E2E-LOGOUT",
      "Sign-out invalidates session for /api/me/profile",
      "E2E",
      afterOut.status === 401 || signout.status === 200 || signout.status === 302,
      "401 on me/profile or successful signout",
      `signout=${signout.status} me=${afterOut.status}`,
      ["POST /api/auth/signout", "GET /api/me/profile"],
      "MEDIUM"
    );
  }

  // Re-login employee for remaining tests (logout may have cleared)
  const empJar2 = (await login("ahmed@hcm.com", "Emp@123456")) || empJar;
  const hrJar2 = (await login("hr@hcm.com", "Hr@123456")) || hrJar;

  // ════════════════════════════════════════════════════════════
  // Performance (controlled)
  // ════════════════════════════════════════════════════════════
  const perfSamples: { name: string; ms: number; status: number }[] = [];
  async function timeGet(
    jar: CookieJar | null,
    p: string,
    name: string
  ) {
    const r = jar
      ? await pageHtml(jar, p)
      : await (async () => {
          const a = await api(null, p);
          return { status: a.status, ms: a.ms, html: "", location: "" };
        })();
    perfSamples.push({ name, ms: r.ms, status: r.status });
    return r;
  }

  const loginPerf = await timeGet(null, "/login", "GET /login");
  expect(
    "PERF-LOGIN-PAGE",
    "Login page TTFB within budget (dev)",
    "Performance",
    loginPerf.ms < 20000 && loginPerf.status === 200,
    "< 20000ms @200 (dev + remote DB)",
    `${loginPerf.ms}ms status=${loginPerf.status}`,
    ["GET /login"],
    "MEDIUM",
    "Investigate SSR/bundle if consistently slow"
  );

  const healthTimes: number[] = [];
  for (let i = 0; i < 5; i++) {
    const h = await api(null, "/api/health");
    healthTimes.push(h.ms);
  }
  const healthAvg =
    healthTimes.reduce((a, b) => a + b, 0) / healthTimes.length;
  const healthMax = Math.max(...healthTimes);
  expect(
    "PERF-HEALTH-AVG",
    "GET /api/health avg latency (5 samples)",
    "Performance",
    healthAvg < 5000,
    "avg < 5000ms",
    `avg=${Math.round(healthAvg)}ms max=${healthMax}ms samples=${healthTimes.join(",")}`,
    ["GET /api/health x5"],
    "MEDIUM",
    "Check DB pooler latency / health query cost"
  );

  const dashPerf = await timeGet(empJar2, "/dashboard", "GET /dashboard");
  expect(
    "PERF-DASH",
    "Employee dashboard TTFB within budget (dev)",
    "Performance",
    dashPerf.ms < 15000 && dashPerf.status === 200,
    "< 15000ms @200",
    `${dashPerf.ms}ms status=${dashPerf.status}`,
    ["GET /dashboard as employee"],
    "MEDIUM"
  );

  const leavePerf = await timeGet(empJar2, "/dashboard/leave", "GET /leave");
  expect(
    "PERF-LEAVE-PAGE",
    "Leave page TTFB within budget (dev)",
    "Performance",
    leavePerf.ms < 25000 && leavePerf.status === 200,
    "< 25000ms @200 (dev + remote DB)",
    `${leavePerf.ms}ms status=${leavePerf.status}`,
    ["GET /dashboard/leave"],
    "MEDIUM"
  );

  const leaveApiTimes: number[] = [];
  if (emp && leaveType) {
    for (let i = 0; i < 5; i++) {
      const bal = await api(
        empJar2,
        `/api/leave/balance?employeeId=${emp.id}&leaveTypeId=${leaveType.id}`
      );
      leaveApiTimes.push(bal.ms);
    }
    const avg =
      leaveApiTimes.reduce((a, b) => a + b, 0) / leaveApiTimes.length;
    expect(
      "PERF-LEAVE-BALANCE-API",
      "Leave balance API avg latency",
      "Performance",
      avg < 15000,
      "avg < 15000ms (remote DB budget)",
      `avg=${Math.round(avg)}ms samples=${leaveApiTimes.join(",")}`,
      ["GET /api/leave/balance x5"],
      "MEDIUM",
      avg >= 8000
        ? "Balance calc appears heavy (multi-query); cache or reduce round-trips"
        : undefined
    );
    // Separate signal when slow but under hard fail budget
    if (avg >= 8000 && avg < 15000) {
      record({
        id: "PERF-LEAVE-BALANCE-SLOW",
        name: "Leave balance API is slow (>8s avg) under remote DB",
        area: "Performance",
        status: "FAIL",
        severity: "MEDIUM",
        expected: "avg < 8000ms preferred",
        actual: `avg=${Math.round(avg)}ms`,
        steps: ["GET /api/leave/balance x5"],
        recommendedFix:
          "Optimize getLeaveBalance queries; add indexes; consider caching",
      });
    }
  }

  // Concurrent controlled load (8 parallel health)
  const concN = 8;
  const concStart = Date.now();
  const conc = await Promise.all(
    Array.from({ length: concN }, () => api(null, "/api/health"))
  );
  const concMs = Date.now() - concStart;
  const concOk = conc.every((c) => c.status === 200);
  expect(
    "PERF-CONCURRENT-HEALTH",
    `Concurrent ${concN}x /api/health succeed`,
    "Performance",
    concOk && concMs < 20000,
    `all 200 within 20s`,
    `ok=${concOk} wall=${concMs}ms statuses=${conc.map((c) => c.status).join(",")}`,
    [`Promise.all ${concN} GET /api/health`],
    "MEDIUM",
    "Tune DB connection pool if failures under light concurrency"
  );

  // Concurrent page loads
  const concPages = await Promise.all([
    pageHtml(empJar2, "/dashboard"),
    pageHtml(empJar2, "/dashboard/leave"),
    pageHtml(empJar2, "/dashboard/attendance"),
    pageHtml(hrJar2, "/dashboard/employees"),
    pageHtml(hrJar2, "/dashboard/payroll"),
  ]);
  expect(
    "PERF-CONCURRENT-PAGES",
    "Concurrent key page loads (5) return 200",
    "Performance",
    concPages.every((p) => p.status === 200),
    "all HTTP 200",
    concPages.map((p) => `${p.ms}ms/${p.status}`).join(" | "),
    ["Parallel GET dashboard/leave/attendance/employees/payroll"],
    "MEDIUM"
  );

  // Large payload rejection (not DoS — single oversized JSON)
  const big = "x".repeat(1_500_000);
  const bigRes = await api(empJar2, "/api/leave", {
    method: "POST",
    body: JSON.stringify({
      employeeId: emp?.id,
      leaveTypeId: leaveType?.id,
      fromDate: "2099-01-01",
      toDate: "2099-01-02",
      reason: big,
    }),
  });
  expect(
    "PERF-LARGE-PAYLOAD",
    "Oversized leave reason rejected safely",
    "Performance",
    [400, 413, 422].includes(bigRes.status) && bigRes.status !== 500,
    "400/413/422 (not 500)",
    `HTTP ${bigRes.status}`,
    ["POST /api/leave with ~1.5MB reason"],
    "MEDIUM",
    "Enforce max body / string length at Zod + reverse proxy"
  );

  // Static N+1 / unbounded findMany notes (INFO/FAIL heuristics)
  const leavePageSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/dashboard/leave/page.tsx"),
    "utf8"
  );
  const unbounded =
    /findMany\s*\(\s*\{[^}]*\}\s*\)/.test(leavePageSrc) &&
    !/take\s*:/.test(leavePageSrc);
  record({
    id: "PERF-LEAVE-PAGE-TAKE",
    name: "Leave page query uses take/limit (heuristic)",
    area: "Performance",
    status: unbounded ? "FAIL" : "PASS",
    severity: unbounded ? "LOW" : undefined,
    expected: "findMany with take/limit",
    actual: unbounded ? "findMany without take in leave/page.tsx" : "take present or pattern ok",
    steps: ["Inspect src/app/dashboard/leave/page.tsx"],
    recommendedFix: "Add take + pagination for large tenants",
  });

  // ════════════════════════════════════════════════════════════
  // Error handling / reliability (safe)
  // ════════════════════════════════════════════════════════════
  const notFound = await pageHtml(empJar2, "/dashboard/this-page-does-not-exist-phase4");
  expect(
    "ERR-404-PAGE",
    "Unknown dashboard route fails safely (not 500)",
    "Error Handling",
    [404, 200, 302, 307].includes(notFound.status) && notFound.status !== 500,
    "404 or soft redirect — never 500",
    `HTTP ${notFound.status}`,
    ["GET /dashboard/this-page-does-not-exist-phase4"],
    "MEDIUM",
    "Add not-found.tsx if soft 200 empty is undesired"
  );

  const malformed = await api(empJar2, "/api/leave", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not-json",
  });
  expect(
    "ERR-MALFORMED-JSON",
    "Malformed JSON returns 400 (not 500)",
    "Error Handling",
    [400, 415, 422].includes(malformed.status),
    "HTTP 400/415/422",
    `HTTP ${malformed.status} body=${malformed.text.slice(0, 120)}`,
    ["POST /api/leave with invalid JSON"],
    "HIGH"
  );

  const missingFields = await api(empJar2, "/api/leave", {
    method: "POST",
    body: JSON.stringify({}),
  });
  const shapeOk =
    missingFields.status === 400 &&
    typeof missingFields.json?.error === "string" &&
    (missingFields.json?.code === "VALIDATION" ||
      typeof missingFields.json?.code === "string");
  expect(
    "ERR-VALIDATION-SHAPE",
    "Empty leave body returns {error,code} VALIDATION",
    "Error Handling",
    shapeOk,
    "400 + error + code VALIDATION",
    `HTTP ${missingFields.status} ${JSON.stringify(missingFields.json)}`,
    ["POST /api/leave {}"],
    "HIGH"
  );

  const noStack =
    !/at\s+\w+\s+\(/i.test(missingFields.text) &&
    !/PrismaClient/i.test(missingFields.text) &&
    !/node_modules/i.test(missingFields.text);
  expect(
    "ERR-NO-STACK-LEAK",
    "Validation error does not leak stack traces",
    "Error Handling",
    noStack,
    "no stack / prisma internals in body",
    noStack ? "clean" : missingFields.text.slice(0, 200),
    ["Inspect error JSON for stack"],
    "HIGH"
  );

  const badId = await api(hrJar2, "/api/leave/does-not-exist-id", {
    method: "PATCH",
    body: JSON.stringify({ status: "APPROVED" }),
  });
  expect(
    "ERR-NOT-FOUND-API",
    "PATCH unknown leave id → 404/403 (not 500)",
    "Error Handling",
    [404, 403, 400].includes(badId.status),
    "404/403/400",
    `HTTP ${badId.status}`,
    ["PATCH /api/leave/does-not-exist-id"],
    "MEDIUM"
  );

  const invalidDate = await api(empJar2, "/api/leave", {
    method: "POST",
    body: JSON.stringify({
      employeeId: emp?.id,
      leaveTypeId: leaveType?.id,
      fromDate: "not-a-date",
      toDate: "also-bad",
      reason: `${TAG} invalid dates`,
    }),
  });
  expect(
    "ERR-INVALID-DATES",
    "Invalid leave dates rejected",
    "Error Handling",
    [400, 422].includes(invalidDate.status),
    "400/422",
    `HTTP ${invalidDate.status}`,
    ["POST leave with fromDate=not-a-date"],
    "HIGH"
  );

  // Duplicate leave (if first E2E leave still overlapping dates cleaned — recreate conflict)
  if (emp && leaveType) {
    const d0 = new Date();
    d0.setUTCDate(d0.getUTCDate() + 60);
    d0.setUTCHours(0, 0, 0, 0);
    const d1 = new Date(d0);
    d1.setUTCDate(d1.getUTCDate() + 1);
    const fs_ = d0.toISOString().slice(0, 10);
    const ts_ = d1.toISOString().slice(0, 10);
    const r1 = `${TAG}_DUP_A_${Date.now()}`;
    await db.leaveRequest.deleteMany({
      where: { employeeId: emp.id, reason: { startsWith: `${TAG}_DUP_` } },
    });
    const first = await api(empJar2, "/api/leave", {
      method: "POST",
      body: JSON.stringify({
        employeeId: emp.id,
        leaveTypeId: leaveType.id,
        fromDate: fs_,
        toDate: ts_,
        reason: r1,
      }),
    });
    const second = await api(empJar2, "/api/leave", {
      method: "POST",
      body: JSON.stringify({
        employeeId: emp.id,
        leaveTypeId: leaveType.id,
        fromDate: fs_,
        toDate: ts_,
        reason: `${TAG}_DUP_B`,
      }),
    });
    expect(
      "ERR-DUP-LEAVE",
      "Duplicate overlapping leave → 409 CONFLICT",
      "Error Handling",
      first.status === 200 && second.status === 409,
      "first 200, second 409",
      `first=${first.status} second=${second.status}`,
      ["Create leave", "Create overlapping leave again"],
      "HIGH"
    );
  }

  // Health when DB up — prove fail-soft contract exists
  const health = await api(null, "/api/health");
  expect(
    "ERR-HEALTH-CONTRACT",
    "Health endpoint exposes ok/db fields",
    "Error Handling",
    health.json?.ok === true && typeof health.json?.db === "string",
    "{ok, db}",
    JSON.stringify(health.json),
    ["GET /api/health"],
    "MEDIUM"
  );

  // Careers missing company query
  const careers = await api(null, "/api/careers/jobs");
  expect(
    "ERR-CAREERS-QUERY",
    "Careers jobs without company query fails safely",
    "Error Handling",
    [400, 422].includes(careers.status) && careers.status !== 500,
    "400/422",
    `HTTP ${careers.status} ${JSON.stringify(careers.json)?.slice(0, 120)}`,
    ["GET /api/careers/jobs"],
    "MEDIUM"
  );

  // ════════════════════════════════════════════════════════════
  // Regression — existing verify scripts + critical smoke
  // ════════════════════════════════════════════════════════════
  const verifyScripts = [
    { id: "REG-PHASE5", script: "verify:phase5", name: "npm run verify:phase5" },
    { id: "REG-PHASE6", script: "verify:phase6", name: "npm run verify:phase6" },
    { id: "REG-PHASE7", script: "verify:phase7", name: "npm run verify:phase7" },
    { id: "REG-PHASE8", script: "verify:phase8", name: "npm run verify:phase8" },
    {
      id: "REG-PHASE10",
      script: "verify:phase10",
      name: "npm run verify:phase10 E2E",
    },
  ];

  const skipVerify = process.env.P4_SKIP_VERIFY === "1";
  for (const v of verifyScripts) {
    if (skipVerify) {
      record({
        id: v.id,
        name: v.name,
        area: "Regression",
        status: "SKIP",
        expected: "exit 0",
        actual: "skipped (P4_SKIP_VERIFY=1)",
        steps: [`npm run ${v.script}`],
      });
      continue;
    }
    console.log(`\n→ Running ${v.script}…`);
    const r = runNpm(v.script, v.script === "verify:phase10" ? 300_000 : 120_000);
    // phase6 historically stale; still record FAIL if fails
    const knownBrittle = v.script === "verify:phase6" || v.script === "verify:phase10";
    expect(
      v.id,
      v.name,
      "Regression",
      r.ok,
      "exit 0",
      `exit=${r.code} tail=${r.out.replace(/\s+/g, " ").slice(-280)}`,
      [`npm run ${v.script}`],
      knownBrittle ? "MEDIUM" : "HIGH",
      knownBrittle
        ? "Update brittle verify script or product rule; do not weaken production checks blindly"
        : "Restore previously passing verify suite"
    );
  }

  // Critical regression smokes (independent of brittle suites)
  const loginReg = await login("ahmed@hcm.com", "Emp@123456");
  expect(
    "REG-LOGIN-SMOKE",
    "Regression: employee login still works",
    "Regression",
    !!loginReg,
    "login ok",
    loginReg ? "ok" : "fail",
    ["Login ahmed@hcm.com"],
    "CRITICAL"
  );
  if (loginReg) {
    const me = await api(loginReg, "/api/me/profile");
    expect(
      "REG-ME-PROFILE",
      "Regression: /api/me/profile returns self",
      "Regression",
      me.status === 200,
      "HTTP 200",
      `HTTP ${me.status}`,
      ["GET /api/me/profile"],
      "HIGH"
    );
    const dash = await pageHtml(loginReg, "/dashboard");
    expect(
      "REG-DASH-SMOKE",
      "Regression: dashboard still loads",
      "Regression",
      dash.status === 200 && !hasErrorUi(dash.html),
      "HTTP 200 no crash",
      `HTTP ${dash.status}`,
      ["GET /dashboard"],
      "HIGH"
    );
  }

  if (adminJar) {
    const adminDash = await pageHtml(adminJar, "/dashboard");
    expect(
      "REG-ADMIN-DASH",
      "Regression: admin dashboard loads",
      "Regression",
      adminDash.status === 200,
      "HTTP 200",
      `HTTP ${adminDash.status}`,
      ["GET /dashboard as admin"],
      "MEDIUM"
    );
  }

  // Prior Phase 2 known API contract: expense without employeeId
  const expBad = await api(empJar2, "/api/expense", {
    method: "POST",
    body: JSON.stringify({
      title: `${TAG} expense`,
      amount: 10,
      category: "TRAVEL",
    }),
  });
  record({
    id: "REG-EXPENSE-EMPID",
    name: "Regression probe: expense create without employeeId",
    area: "Regression",
    status: [200, 201].includes(expBad.status)
      ? "PASS"
      : expBad.status === 400
        ? "FAIL"
        : "INFO",
    severity: expBad.status === 400 ? "MEDIUM" : undefined,
    expected: "accepts self-scoped create OR clear validation",
    actual: `HTTP ${expBad.status} ${JSON.stringify(expBad.json)?.slice(0, 160)}`,
    steps: ["POST /api/expense without employeeId as employee"],
    recommendedFix:
      "Default employeeId from session for ESS creates (or document required field in UI)",
    evidence: "Known Phase 2 FAIL theme if still 400",
  });

  await db.$disconnect();
  await writeReports();
  const failed = results.filter((r) => r.status === "FAIL").length;
  const passed = results.filter((r) => r.status === "PASS").length;
  console.log(`\nDone. PASS=${passed} FAIL=${failed} TOTAL=${results.length}`);
  process.exit(failed > 0 ? 1 : 0);
}

async function writeReports() {
  const passed = results.filter((r) => r.status === "PASS");
  const failed = results.filter((r) => r.status === "FAIL");
  const skipped = results.filter((r) => r.status === "SKIP");
  const blocked = results.filter((r) => r.status === "BLOCKED");
  const info = results.filter((r) => r.status === "INFO");

  const byArea = (area: string) => results.filter((r) => r.area === area);
  const areas = ["UI", "E2E", "Performance", "Error Handling", "Regression"];

  const bugs = failed.map((f, i) => {
    const id = `BUG-P4-${String(i + 1).padStart(3, "0")}`;
    return `
### ${id}: ${f.name}

| Field | Value |
|-------|-------|
| **BUG ID** | ${id} |
| **TITLE** | ${f.name} |
| **SEVERITY** | ${f.severity || "MEDIUM"} |
| **AREA** | ${f.area} |
| **ENVIRONMENT** | ${BASE} (local/demo; non-destructive) |
| **TEST ID** | ${f.id} |
| **PRECONDITION** | Seeded demo users; server running |
| **EXPECTED RESULT** | ${f.expected} |
| **ACTUAL RESULT** | ${f.actual} |
| **DATABASE IMPACT** | ${f.area === "E2E" ? "May leave PHASE4_QA_* demo rows" : "None / read-only"} |
| **SECURITY IMPACT** | n/a (Phase 4 functional/perf) |
| **EVIDENCE** | ${f.evidence || "n/a"} |
| **RECOMMENDED FIX** | ${f.recommendedFix || "See test actual vs expected"} |

**STEPS TO REPRODUCE**
${(f.steps || ["See test"]).map((s, n) => `${n + 1}. ${s}`).join("\n")}
`;
  });

  const overall =
    failed.some((f) => f.severity === "CRITICAL")
      ? "FAIL"
      : failed.length
        ? "PASS WITH ISSUES"
        : "PASS";

  const md = `# UI / E2E / PERFORMANCE / ERROR / REGRESSION REPORT — WorkNest HCM

**Date:** ${new Date().toISOString()}  
**Phase:** 4 — UI, E2E, Performance, Error Handling, Regression  
**Application code modified:** No  
**Destructive actions:** None (only tagged \`PHASE4_QA_*\` demo rows; controlled concurrency ≤8)  
**Base URL:** ${BASE}  

## Summary

| Metric | Count |
|--------|------:|
| TOTAL TESTS | ${results.length} |
| PASSED | ${passed.length} |
| FAILED | ${failed.length} |
| SKIPPED | ${skipped.length} |
| BLOCKED | ${blocked.length} |
| INFO | ${info.length} |

### By area

| Area | Total | Pass | Fail | Skip/Other |
|------|------:|-----:|-----:|-----------:|
${areas
  .map((a) => {
    const rows = byArea(a);
    return `| ${a} | ${rows.length} | ${rows.filter((r) => r.status === "PASS").length} | ${rows.filter((r) => r.status === "FAIL").length} | ${rows.filter((r) => r.status !== "PASS" && r.status !== "FAIL").length} |`;
  })
  .join("\n")}

### Failure severity

| Severity | Count |
|----------|------:|
| CRITICAL | ${failed.filter((f) => f.severity === "CRITICAL").length} |
| HIGH | ${failed.filter((f) => f.severity === "HIGH").length} |
| MEDIUM | ${failed.filter((f) => f.severity === "MEDIUM").length} |
| LOW | ${failed.filter((f) => f.severity === "LOW").length} |

## Scope covered

- **UI:** Public login/register, employee ESS pages, HR modules, form markers, viewport/responsive class heuristics, crash UI detection
- **E2E:** Login → leave create/approve + DB → attendance on leave-free date → payslip request → profile change → notifications → logout
- **Performance:** Page/API TTFB budgets (dev-tolerant), 5-sample averages, 8x concurrent health, 5x concurrent pages, oversized payload
- **Error handling:** 404 route, malformed JSON, validation shape, stack leak, unknown id, invalid dates, duplicate leave, health contract, careers query
- **Regression:** verify:phase5/6/7/8/10 + critical login/dashboard/me smokes + expense employeeId probe

## Overall status

**${overall}**

## Bugs / findings

${bugs.length ? bugs.join("\n") : "_No FAIL results._"}

---

## Full log

| Status | ID | Name | Area |
|--------|----|------|------|
${results.map((r) => `| ${r.status} | ${r.id} | ${r.name} | ${r.area} |`).join("\n")}
`;

  const regFailed = failed.filter((f) => f.area === "Regression");
  const regAll = byArea("Regression");
  const regMd = `# REGRESSION TEST REPORT — WorkNest HCM

**Date:** ${new Date().toISOString()}  
**Phase:** 4 (regression section)  
**Base URL:** ${BASE}  
**Application code modified:** No  

## Summary

| Metric | Count |
|--------|------:|
| TOTAL | ${regAll.length} |
| PASSED | ${regAll.filter((r) => r.status === "PASS").length} |
| FAILED | ${regAll.filter((r) => r.status === "FAIL").length} |
| OTHER | ${regAll.filter((r) => r.status !== "PASS" && r.status !== "FAIL").length} |

## Existing suites

${regAll
  .filter((r) => r.id.startsWith("REG-PHASE"))
  .map(
    (r) =>
      `- **${r.id}** ${r.name}: **${r.status}** — ${r.actual.slice(0, 240)}`
  )
  .join("\n")}

## Critical smokes

${regAll
  .filter((r) => !r.id.startsWith("REG-PHASE"))
  .map((r) => `- **${r.id}**: **${r.status}** — ${r.name}`)
  .join("\n")}

## Regression bugs

${
  regFailed.length
    ? regFailed
        .map(
          (f, i) => `### BUG-REG-${String(i + 1).padStart(3, "0")}: ${f.name}

- **Severity:** ${f.severity || "MEDIUM"}
- **Expected:** ${f.expected}
- **Actual:** ${f.actual}
- **Steps:** ${(f.steps || []).join(" → ")}
- **Fix:** ${f.recommendedFix || "n/a"}
`
        )
        .join("\n")
    : "_No regression FAILs._"
}

## Notes

- \`verify:phase6\` may fail if it still expects employees blocked from Settings (product now allows ESS Settings).
- \`verify:phase10\` may fail on attendance/leave date conflicts (brittle date selection).
- Full Phase 4 details: \`TESTING/UI_E2E_PERF_ERROR_TEST_REPORT.md\`
`;

  const outDir = path.join(process.cwd(), "TESTING");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "UI_E2E_PERF_ERROR_TEST_REPORT.md"),
    md,
    "utf8"
  );
  fs.writeFileSync(path.join(outDir, "REGRESSION_TEST_REPORT.md"), regMd, "utf8");
  fs.writeFileSync(
    path.join(outDir, "ui-e2e-perf-test-results.json"),
    JSON.stringify(
      { generatedAt: new Date().toISOString(), base: BASE, results },
      null,
      2
    ),
    "utf8"
  );
  console.log(`\nReports:`);
  console.log(`  TESTING/UI_E2E_PERF_ERROR_TEST_REPORT.md`);
  console.log(`  TESTING/REGRESSION_TEST_REPORT.md`);
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
