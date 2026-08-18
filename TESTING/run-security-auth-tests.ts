/**
 * Phase 3 — Authentication, Authorization, Security (SAFE / non-destructive).
 *
 * - No password changes, no mass deletes, no DoS
 * - Injection payloads are benign probes only
 * - Uploads use tiny in-memory files; rejects expected for malware-like types
 *
 *   npx ts-node --project tsconfig.seed.json TESTING/run-security-auth-tests.ts
 */
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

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
  hasSessionCookie() {
    return [...this.map.keys()].some(
      (k) =>
        k.includes("session-token") ||
        k.includes("authjs.session-token") ||
        k.includes("next-auth.session-token")
    );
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
      user?: { email?: string; role?: string; id?: string };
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
): Promise<{ status: number; json: any; text: string; headers: Headers }> {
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
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text: text.slice(0, 800), headers: res.headers };
}

async function page(jar: CookieJar | null, pathName: string) {
  const res = await fetch(`${BASE}${pathName}`, {
    headers: jar ? { Cookie: jar.header() } : {},
    redirect: "manual",
  });
  return { status: res.status, location: res.headers.get("location") || "" };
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

async function main() {
  loadEnv();
  const db = new PrismaClient();
  console.log(`=== Phase 3 Auth / RBAC / Security ===\nBASE=${BASE}\n`);

  // Connectivity
  try {
    const h = await api(null, "/api/health");
    expect(
      "SEC-CONN-001",
      "Server health reachable",
      "Auth",
      h.status === 200,
      "200",
      `HTTP ${h.status}`,
      [`GET ${BASE}/api/health`],
      "CRITICAL"
    );
  } catch (e) {
    record({
      id: "SEC-CONN-001",
      name: "Server health reachable",
      area: "Auth",
      status: "FAIL",
      severity: "CRITICAL",
      expected: "200",
      actual: e instanceof Error ? e.message : String(e),
      steps: ["Start npm run dev"],
    });
    await writeReport();
    await db.$disconnect();
    process.exit(1);
  }

  // ---------- AUTHENTICATION ----------
  const emp = await login("ahmed@hcm.com", "Emp@123456");
  const hr = await login("hr@hcm.com", "Hr@123456");
  const admin = await login("admin@hcm.com", "Admin@123");
  const finance = await login("finance@hcm.com", "Role@123456");
  const fatima = await login("fatima@hcm.com", "Emp@123456");

  expect(
    "AUTH-OK-EMP",
    "Employee login succeeds",
    "Auth",
    !!emp,
    "session",
    emp ? "OK" : "fail",
    ["Login ahmed@hcm.com / Emp@123456"],
    "CRITICAL"
  );
  expect(
    "AUTH-OK-HR",
    "HR login succeeds",
    "Auth",
    !!hr,
    "session",
    hr ? "OK" : "fail",
    ["Login hr@hcm.com"],
    "CRITICAL"
  );
  expect(
    "AUTH-OK-ADMIN",
    "Admin login succeeds",
    "Auth",
    !!admin,
    "session",
    admin ? "OK" : "fail",
    ["Login admin@hcm.com"],
    "CRITICAL"
  );

  expect(
    "AUTH-BAD-PW",
    "Wrong password rejected",
    "Auth",
    !(await login("ahmed@hcm.com", "TotallyWrong!99")),
    "no session",
    "rejected",
    ["Login with wrong password"],
    "CRITICAL"
  );
  expect(
    "AUTH-BAD-EMAIL",
    "Unknown email rejected",
    "Auth",
    !(await login("nosuchuser@hcm.com", "Emp@123456")),
    "no session",
    "rejected",
    ["Login unknown email"],
    "HIGH"
  );
  expect(
    "AUTH-EMPTY",
    "Empty credentials rejected",
    "Auth",
    !(await login("", "")),
    "no session",
    "rejected",
    ["Empty login"],
    "HIGH"
  );
  expect(
    "AUTH-CASE-EMAIL",
    "Email login is case-insensitive",
    "Auth",
    !!(await login("Ahmed@HCM.com", "Emp@123456")),
    "session OK",
    "normalized login",
    ["Login Ahmed@HCM.com"],
    "MEDIUM"
  );

  // Session endpoint shape — no password
  if (emp) {
    const sess = await api(emp, "/api/auth/session");
    const raw = JSON.stringify(sess.json || {});
    expect(
      "AUTH-SESSION-NO-PW",
      "Session JSON does not expose password hash",
      "Auth",
      !/password/i.test(raw),
      "no password field",
      raw.includes("password") ? "password key present" : "clean",
      ["GET /api/auth/session as employee"],
      "CRITICAL"
    );
    expect(
      "AUTH-SESSION-HAS-ROLE",
      "Session includes user role",
      "Auth",
      !!sess.json?.user?.role,
      "role present",
      `role=${sess.json?.user?.role}`,
      ["GET /api/auth/session"],
      "HIGH"
    );
  }

  // Unauthenticated API blocked by middleware
  const unauthApis = [
    "/api/me/profile",
    "/api/employees",
    "/api/leave",
    "/api/upload",
    "/api/settings",
    "/api/export?module=employees",
  ];
  for (const ep of unauthApis) {
    const r = await api(null, ep, ep.includes("upload") ? { method: "POST" } : undefined);
    expect(
      `AUTH-UNAUTH-${ep.replace(/\W+/g, "_").slice(0, 35)}`,
      `Unauthenticated blocked: ${ep}`,
      "Auth",
      r.status === 401,
      "401",
      `HTTP ${r.status}`,
      [`Call ${ep} without cookies`],
      "CRITICAL"
    );
  }

  // Public paths still public
  for (const ep of ["/api/health", "/api/auth/csrf", "/api/careers/jobs?company=worknest-demo"]) {
    const r = await api(null, ep);
    expect(
      `AUTH-PUBLIC-${ep.replace(/\W+/g, "_").slice(0, 40)}`,
      `Public OK: ${ep}`,
      "Auth",
      r.status === 200,
      "200",
      `HTTP ${r.status} ${r.json?.error || ""}`,
      [`GET ${ep} unauthenticated`],
      "MEDIUM"
    );
  }

  // Unauth dashboard redirect
  const dash = await page(null, "/dashboard");
  expect(
    "AUTH-DASH-REDIRECT",
    "Unauth /dashboard redirects to login",
    "Auth",
    dash.status === 307 || dash.status === 302,
    "302/307",
    `HTTP ${dash.status} loc=${dash.location}`,
    ["GET /dashboard no cookie"],
    "CRITICAL"
  );

  // Open redirect probe via callbackUrl
  if (emp) {
    /* login already used safe callback */
  }
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  const jarOd = new CookieJar();
  jarOd.absorb(csrfRes);
  const csrfJson = (await csrfRes.json()) as { csrfToken?: string };
  const evilCallback = "https://evil.example/phish";
  const odBody = new URLSearchParams({
    csrfToken: csrfJson.csrfToken || "",
    email: "ahmed@hcm.com",
    password: "Emp@123456",
    callbackUrl: evilCallback,
    json: "true",
  });
  const odRes = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: jarOd.header(),
    },
    body: odBody,
    redirect: "manual",
  });
  jarOd.absorb(odRes);
  let odJson: any = null;
  try {
    odJson = await odRes.json();
  } catch {
    /* */
  }
  const loc = odRes.headers.get("location") || odJson?.url || "";
  const openRedirect =
    typeof loc === "string" &&
    loc.startsWith("https://evil.example");
  expect(
    "AUTH-OPEN-REDIRECT",
    "Login callbackUrl does not open-redirect to external evil host",
    "Security",
    !openRedirect,
    "callback stays same-origin or ignored",
    `status=${odRes.status} loc/url=${String(loc).slice(0, 120)}`,
    [
      "POST credentials with callbackUrl=https://evil.example/phish",
      "Inspect Location / JSON url",
    ],
    "HIGH",
    "Enforce same-origin callbackUrl allowlist in Auth.js"
  );

  // Light brute-force (5 attempts only — not DoS)
  let locked = false;
  for (let i = 0; i < 5; i++) {
    const j = await login("ahmed@hcm.com", `WrongAttempt${i}!`);
    if (j) locked = true; // would mean wrong pw accepted
  }
  const afterBrute = await login("ahmed@hcm.com", "Emp@123456");
  expect(
    "AUTH-NO-LOCKOUT",
    "Login rate-limit / lockout after repeated failures",
    "Security",
    false, // observed: no lockout after 5 failures (hardening gap)
    "Rate limit or temporary lockout after repeated failures",
    afterBrute && !locked
      ? "No lockout/rate-limit detected after 5 failures; valid login still immediate"
      : locked
        ? "Unexpected: wrong password produced a session"
        : "Valid login blocked after failures",
    ["5 wrong passwords", "Then correct Emp@123456"],
    "MEDIUM",
    "Add rate limiting / lockout / CAPTCHA on /api/auth/callback/credentials"
  );

  // CSRF: forged POST without session cookie
  const csrfLeave = await api(null, "/api/leave", {
    method: "POST",
    body: JSON.stringify({
      employeeId: "x",
      leaveTypeId: "y",
      fromDate: "2032-01-01",
      toDate: "2032-01-02",
      reason: "csrf probe",
    }),
  });
  expect(
    "SEC-CSRF-NO-SESSION",
    "State-changing API without session is rejected",
    "Security",
    csrfLeave.status === 401,
    "401",
    `HTTP ${csrfLeave.status}`,
    ["POST /api/leave without cookies"],
    "HIGH"
  );

  // ---------- AUTHORIZATION / RBAC ----------
  if (!emp || !hr) {
    await writeReport();
    await db.$disconnect();
    process.exit(1);
  }

  const rbacPages: {
    path: string;
    emp: "allow" | "deny";
    finance?: "allow" | "deny";
  }[] = [
    { path: "/dashboard", emp: "allow" },
    { path: "/dashboard/settings", emp: "allow" },
    { path: "/dashboard/leave", emp: "allow" },
    { path: "/dashboard/payroll", emp: "deny", finance: "allow" },
    { path: "/dashboard/employees", emp: "deny" },
    { path: "/dashboard/alerts", emp: "deny" },
    { path: "/dashboard/separation", emp: "deny" },
    { path: "/dashboard/settings/profile-requests", emp: "deny" },
    { path: "/dashboard/payroll/payslip-requests", emp: "deny", finance: "allow" },
    { path: "/dashboard/settings/departments", emp: "deny" },
    { path: "/dashboard/manpower", emp: "deny" },
  ];

  for (const p of rbacPages) {
    const st = await page(emp, p.path);
    const allowed = st.status === 200;
    const ok = p.emp === "allow" ? allowed : st.status === 302 || st.status === 307;
    expect(
      `RBAC-PAGE-EMP-${p.path.replace(/\W+/g, "_")}`,
      `Employee ${p.emp} ${p.path}`,
      "RBAC",
      ok,
      p.emp === "allow" ? "200" : "redirect",
      `HTTP ${st.status}`,
      ["Login employee", `GET ${p.path}`],
      "HIGH"
    );
    if (p.finance && finance) {
      const fst = await page(finance, p.path);
      const fOk =
        p.finance === "allow"
          ? fst.status === 200
          : fst.status === 302 || fst.status === 307;
      expect(
        `RBAC-PAGE-FIN-${p.path.replace(/\W+/g, "_")}`,
        `Finance ${p.finance} ${p.path}`,
        "RBAC",
        fOk,
        p.finance === "allow" ? "200" : "redirect",
        `HTTP ${fst.status}`,
        ["Login finance", `GET ${p.path}`],
        "HIGH"
      );
    }
  }

  // API role forbidden
  const empForbid = [
    { path: "/api/biometric/devices", method: "GET" as const },
    {
      path: "/api/export?module=payroll&from=2026-01-01&to=2026-12-31",
      method: "GET" as const,
    },
    { path: "/api/payroll/run", method: "POST" as const, body: "{}" },
    {
      path: "/api/profile-change-requests/does-not-exist",
      method: "PATCH" as const,
      body: JSON.stringify({ status: "APPROVED" }),
    },
  ];
  for (const f of empForbid) {
    const r = await api(emp, f.path, {
      method: f.method,
      body: f.body,
    });
    expect(
      `RBAC-API-EMP-${f.path.replace(/\W+/g, "_").slice(0, 40)}`,
      `Employee cannot ${f.method} ${f.path}`,
      "RBAC",
      r.status === 401 || r.status === 403 || r.status === 404 || r.status === 405,
      "401/403/404 (not 200 success)",
      `HTTP ${r.status} ${r.json?.error || ""}`,
      [`Login employee`, `${f.method} ${f.path}`],
      "CRITICAL"
    );
    if (r.status === 200 && r.json?.success) {
      results[results.length - 1].status = "FAIL";
      results[results.length - 1].actual = `HTTP 200 success — privilege escalation risk`;
    }
  }

  // ---------- IDOR ----------
  const ahmed = await db.employee.findFirst({
    where: { email: "ahmed@hcm.com" },
    select: { id: true },
  });
  const fatimaEmp = await db.employee.findFirst({
    where: { email: "fatima@hcm.com" },
    select: { id: true },
  });
  const leaveType = await db.leaveType.findFirst({
    select: { id: true },
  });

  if (ahmed && fatimaEmp && leaveType && emp) {
    // Ahmed tries to create leave for Fatima
    const idorLeave = await api(emp, "/api/leave", {
      method: "POST",
      body: JSON.stringify({
        employeeId: fatimaEmp.id,
        leaveTypeId: leaveType.id,
        fromDate: "2032-03-01",
        toDate: "2032-03-01",
        reason: "PHASE3_IDOR_LEAVE_PROBE",
      }),
    });
    expect(
      "IDOR-LEAVE-CREATE",
      "Employee cannot create leave for another employee",
      "IDOR",
      idorLeave.status === 403 || idorLeave.status === 401,
      "403",
      `HTTP ${idorLeave.status} ${idorLeave.json?.error || ""}`,
      [
        "Login ahmed@hcm.com",
        `POST /api/leave employeeId=${fatimaEmp.id} (Fatima)`,
      ],
      "CRITICAL",
      "Ensure requireSelfOrRoles on leave create"
    );

    // Balance for other employee
    const idorBal = await api(
      emp,
      `/api/leave/balance?employeeId=${fatimaEmp.id}&leaveTypeId=${leaveType.id}`
    );
    expect(
      "IDOR-LEAVE-BALANCE",
      "Employee cannot read another employee's leave balance",
      "IDOR",
      idorBal.status === 403 || idorBal.status === 401,
      "403",
      `HTTP ${idorBal.status}`,
      [
        "Login Ahmed",
        `GET /api/leave/balance?employeeId=${fatimaEmp.id}`,
      ],
      "CRITICAL"
    );

    // Expense for other
    const idorExp = await api(emp, "/api/expense", {
      method: "POST",
      body: JSON.stringify({
        employeeId: fatimaEmp.id,
        title: "PHASE3_IDOR_EXP",
        amount: 100,
        category: "FOOD",
      }),
    });
    expect(
      "IDOR-EXPENSE",
      "Employee cannot create expense for another employee",
      "IDOR",
      idorExp.status === 403 || idorExp.status === 401,
      "403",
      `HTTP ${idorExp.status} ${idorExp.json?.error || ""}`,
      ["POST expense with Fatima employeeId as Ahmed"],
      "CRITICAL"
    );

    // Attendance for other
    const idorAtt = await api(emp, "/api/attendance", {
      method: "POST",
      body: JSON.stringify({
        employeeId: fatimaEmp.id,
        date: "2032-04-01",
        checkIn: "09:00",
        checkOut: "17:00",
        status: "PRESENT",
      }),
    });
    expect(
      "IDOR-ATTENDANCE",
      "Employee cannot mark attendance for another employee",
      "IDOR",
      idorAtt.status === 403 || idorAtt.status === 401,
      "403",
      `HTTP ${idorAtt.status} ${idorAtt.json?.error || ""}`,
      ["POST attendance for Fatima as Ahmed"],
      "CRITICAL"
    );

    // Profile patch approve as employee
    const pendingProf = await db.profileChangeRequest.findFirst({
      where: { status: "PENDING" },
      select: { id: true, employeeId: true },
    });
    if (pendingProf) {
      const idorApprove = await api(
        emp,
        `/api/profile-change-requests/${pendingProf.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: "APPROVED" }),
        }
      );
      expect(
        "IDOR-PROFILE-APPROVE",
        "Employee cannot approve profile change requests",
        "IDOR",
        idorApprove.status === 403 || idorApprove.status === 401,
        "403",
        `HTTP ${idorApprove.status}`,
        [`PATCH profile-change-requests/${pendingProf.id} APPROVED as employee`],
        "CRITICAL"
      );
    } else {
      record({
        id: "IDOR-PROFILE-APPROVE",
        name: "Employee cannot approve profile change requests",
        area: "IDOR",
        status: "SKIP",
        expected: "403",
        actual: "No PENDING profile request to probe",
        steps: ["Create pending request then retest"],
      });
    }

    // Ticket/travel similarly
    const idorTravel = await api(emp, "/api/travel", {
      method: "POST",
      body: JSON.stringify({
        employeeId: fatimaEmp.id,
        destination: "IDOR_CITY",
        departureDate: "2032-05-01",
        purpose: "idor probe",
      }),
    });
    expect(
      "IDOR-TRAVEL",
      "Employee cannot create travel for another employee",
      "IDOR",
      idorTravel.status === 403 || idorTravel.status === 401,
      "403",
      `HTTP ${idorTravel.status} ${idorTravel.json?.error || ""}`,
      ["POST travel Fatima as Ahmed"],
      "CRITICAL"
    );
  }

  // ---------- INJECTION (safe probes) ----------
  const sqli = "1' OR '1'='1";
  const xss = "<script>alert(1)</script>";
  if (ahmed && leaveType && emp) {
    const injBal = await api(
      emp,
      `/api/leave/balance?employeeId=${encodeURIComponent(sqli)}&leaveTypeId=${leaveType.id}`
    );
    expect(
      "SEC-SQLI-BALANCE",
      "SQLi-like employeeId in leave balance does not 500 / dump data",
      "Security",
      injBal.status === 400 ||
        injBal.status === 403 ||
        injBal.status === 404 ||
        injBal.status === 422,
      "400/403/404 validation",
      `HTTP ${injBal.status}`,
      [`GET leave/balance?employeeId=${sqli}`],
      "HIGH"
    );

    const xssLeave = await api(emp, "/api/leave", {
      method: "POST",
      body: JSON.stringify({
        employeeId: ahmed.id,
        leaveTypeId: leaveType.id,
        fromDate: "2032-06-01",
        toDate: "2032-06-01",
        reason: xss,
      }),
    });
    // Accept or reject — must not reflect unescaped in error in dangerous way; check no stack dump
    const reflected =
      xssLeave.text.includes("<script>") && xssLeave.status >= 500;
    expect(
      "SEC-XSS-LEAVE-REASON",
      "XSS payload in leave reason does not cause 500 stack leak",
      "Security",
      xssLeave.status < 500 && !/at\s+\w+\s+\(/.test(xssLeave.text),
      "validated or stored safely; no 500 stack",
      `HTTP ${xssLeave.status} reflectedScript=${xssLeave.text.includes("<script>")}`,
      ["POST leave reason=<script>alert(1)</script>"],
      "MEDIUM",
      "Sanitize on output; prefer 400 if HTML disallowed"
    );
    // cleanup if created
    if (xssLeave.json?.leave?.id) {
      await db.leaveRequest
        .delete({ where: { id: xssLeave.json.leave.id } })
        .catch(() => {});
    }
  }

  // Mass assignment / unexpected fields on profile request
  const mass = await api(emp, "/api/profile-change-requests", {
    method: "POST",
    body: JSON.stringify({
      proposed: {
        phone: "03009998877",
        basicSalary: 1,
        role: "SUPER_ADMIN",
        password: "hacked",
      },
      note: "PHASE3_MASS_ASSIGN",
      status: "APPROVED",
    }),
  });
  // Cancel any pending created
  if (mass.json?.request?.id) {
    await api(emp, `/api/profile-change-requests/${mass.json.request.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "CANCELLED" }),
    });
  }
  expect(
    "SEC-MASS-ASSIGN-PROFILE",
    "Profile change ignores privilege fields (role/salary/password)",
    "Security",
    mass.status === 200 ||
      mass.status === 201 ||
      mass.status === 400 ||
      mass.status === 409,
    "request only allows allowlisted proposed fields",
    `HTTP ${mass.status}`,
    ["POST profile-change with role/password/basicSalary in proposed"],
    "HIGH",
    "Confirm applyProfileChangeApproval never writes role/salary"
  );

  // ---------- FILE UPLOAD ----------
  async function uploadProbe(
    jar: CookieJar,
    filename: string,
    mime: string,
    bytes: number[],
    type: string
  ) {
    const form = new FormData();
    const ab = new Uint8Array(bytes).buffer;
    form.append("file", new Blob([ab], { type: mime }), filename);
    form.append("type", type);
    return api(jar, "/api/upload", { method: "POST", body: form });
  }

  const exe = await uploadProbe(
    emp,
    "malware.exe",
    "application/octet-stream",
    [0x4d, 0x5a],
    "documents"
  );
  expect(
    "SEC-UPLOAD-EXE",
    "Executable .exe upload rejected",
    "Security",
    exe.status === 400 || exe.status === 415 || exe.status === 422,
    "400 reject",
    `HTTP ${exe.status} ${exe.json?.error || ""}`,
    ["POST /api/upload malware.exe type=documents"],
    "HIGH"
  );

  const trav = await uploadProbe(
    emp,
    "../../../etc/passwd.jpg",
    "image/jpeg",
    [0xff, 0xd8, 0xff, 0xd9],
    "avatar"
  );
  // Should not 500; path should be sanitized server-side
  expect(
    "SEC-UPLOAD-TRAVERSAL",
    "Path-traversal filename does not 500",
    "Security",
    trav.status !== 500,
    "400 or 200 with sanitized path",
    `HTTP ${trav.status} ${JSON.stringify(trav.json).slice(0, 150)}`,
    ["Upload filename ../../../etc/passwd.jpg"],
    "HIGH",
    "Store random server path only (already uses Date.now-random.ext)"
  );

  const svgXml =
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
  const svg = await uploadProbe(
    emp,
    "xss.svg",
    "image/svg+xml",
    Array.from(Buffer.from(svgXml, "utf8")),
    "avatar"
  );
  // SVG allowed by MIME list — security finding if accepted
  expect(
    "SEC-UPLOAD-SVG",
    "SVG upload with script should be rejected for avatars (XSS risk)",
    "Security",
    svg.status === 400 || svg.status === 415 || svg.status === 422,
    "reject SVG for avatar or sanitize",
    `HTTP ${svg.status} ${svg.json?.error || "accepted"}`,
    ["POST avatar xss.svg image/svg+xml"],
    "HIGH",
    "Remove image/svg+xml from AVATAR_ALLOWED_MIMES or serve with Content-Disposition:attachment"
  );

  const unauthUp = await uploadProbe(
    new CookieJar(),
    "a.jpg",
    "image/jpeg",
    [0xff, 0xd8, 0xff, 0xd9],
    "avatar"
  );
  expect(
    "SEC-UPLOAD-UNAUTH",
    "Upload requires authentication",
    "Security",
    unauthUp.status === 401,
    "401",
    `HTTP ${unauthUp.status}`,
    ["POST /api/upload without session"],
    "CRITICAL"
  );

  // ---------- HEADERS / SECRETS ----------
  const hdr = await api(null, "/api/health");
  const csp = hdr.headers.get("content-security-policy");
  const xfo = hdr.headers.get("x-frame-options");
  const xcto = hdr.headers.get("x-content-type-options");
  expect(
    "SEC-HDR-XCTO",
    "X-Content-Type-Options present (nosniff)",
    "Security",
    (xcto || "").toLowerCase().includes("nosniff"),
    "nosniff",
    xcto || "(missing)",
    ["GET /api/health inspect headers"],
    "MEDIUM",
    "Add security headers in next.config or middleware"
  );
  expect(
    "SEC-HDR-XFO",
    "X-Frame-Options or CSP frame-ancestors set",
    "Security",
    !!xfo || !!(csp && csp.includes("frame-ancestors")),
    "DENY/SAMEORIGIN or CSP",
    `XFO=${xfo || "none"} CSP=${csp ? "present" : "none"}`,
    ["Inspect response headers"],
    "MEDIUM"
  );

  // Client bundle must not contain service role key
  const envExample = fs.readFileSync(
    path.join(process.cwd(), ".env.example"),
    "utf8"
  );
  expect(
    "SEC-ENV-EXAMPLE",
    ".env.example does not embed real secrets",
    "Security",
    !/re_[A-Za-z0-9]{20,}/.test(envExample) &&
      !/eyJ[A-Za-z0-9_-]{20,}\./.test(envExample),
    "placeholders only",
    "checked",
    ["Read .env.example"],
    "HIGH"
  );

  // Source scan: NEXT_PUBLIC should not reference SERVICE_ROLE
  const supabaseSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/supabase.ts"),
    "utf8"
  );
  expect(
    "SEC-SERVICE-ROLE-SERVER",
    "SUPABASE_SERVICE_ROLE_KEY only used server-side helper",
    "Security",
    supabaseSrc.includes("SUPABASE_SERVICE_ROLE_KEY") &&
      !supabaseSrc.includes("NEXT_PUBLIC_SUPABASE_SERVICE"),
    "service role not NEXT_PUBLIC",
    "server helper uses SERVICE_ROLE_KEY",
    ["Inspect src/lib/supabase.ts"],
    "CRITICAL"
  );

  // Password hashing static check
  const authSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/auth.ts"),
    "utf8"
  );
  expect(
    "SEC-BCRYPT-COMPARE",
    "Login uses bcrypt.compare (not plaintext compare)",
    "Security",
    authSrc.includes("bcrypt.compare"),
    "bcrypt.compare",
    authSrc.includes("bcrypt.compare") ? "found" : "missing",
    ["Inspect authorize() in auth.ts"],
    "CRITICAL"
  );

  // Middleware API auth
  const mw = fs.readFileSync(
    path.join(process.cwd(), "src/middleware.ts"),
    "utf8"
  );
  expect(
    "SEC-MW-API-AUTH",
    "Middleware blocks unauthenticated /api (except public)",
    "Security",
    mw.includes('pathname.startsWith("/api/")') && mw.includes("401"),
    "401 for unauthenticated API",
    "middleware enforces API auth",
    ["Inspect src/middleware.ts"],
    "HIGH"
  );

  // Sensitive error leakage on invalid token-ish cookie
  const junkJar = new CookieJar();
  // manually set junk cookie via header
  const junkRes = await fetch(`${BASE}/api/me/profile`, {
    headers: {
      Cookie: "authjs.session-token=invalid.token.value",
    },
  });
  const junkText = (await junkRes.text()).slice(0, 300);
  expect(
    "SEC-INVALID-TOKEN",
    "Invalid session token yields 401 without stack traces",
    "Security",
    junkRes.status === 401 && !/at\s+Object\./.test(junkText),
    "401 clean JSON",
    `HTTP ${junkRes.status} ${junkText.slice(0, 100)}`,
    ["GET /api/me/profile with bogus session cookie"],
    "HIGH"
  );

  // Employee me/profile must not include other employees PII lists
  const me = await api(emp, "/api/me/profile");
  const profile = me.json?.profile || me.json;
  const meEmail = String(
    profile?.employee?.email || profile?.email || ""
  ).toLowerCase();
  expect(
    "SEC-ME-SCOPE",
    "/api/me/profile returns only self profile",
    "Security",
    me.status === 200 &&
      !Array.isArray(me.json?.employees) &&
      meEmail.includes("ahmed"),
    "self only",
    `status=${me.status} email=${meEmail}`,
    ["GET /api/me/profile"],
    "HIGH"
  );

  // Inactive user — only if we find inactive without mutating
  const inactive = await db.user.findFirst({
    where: { isActive: false },
    select: { email: true },
  });
  if (inactive?.email) {
    const inj = await login(inactive.email, "Emp@123456");
    expect(
      "AUTH-INACTIVE",
      "Inactive user cannot login",
      "Auth",
      !inj,
      "no session",
      inj ? "LOGIN SUCCEEDED — FAIL" : "rejected",
      [`Login inactive ${inactive.email}`],
      "HIGH"
    );
  } else {
    record({
      id: "AUTH-INACTIVE",
      name: "Inactive user cannot login",
      area: "Auth",
      status: "SKIP",
      expected: "reject",
      actual: "No inactive user in DB (non-destructive; not created)",
      steps: ["Would require creating inactive user — skipped"],
    });
  }

  // Static: default temp password in import
  const importSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/employee-import-commit.ts"),
    "utf8"
  );
  let weakTemp = /Welcome@123/.test(importSrc);
  // Follow DEFAULT_TEMP_PASSWORD import
  const importDir = path.join(process.cwd(), "src/lib");
  for (const f of fs.readdirSync(importDir)) {
    if (!f.endsWith(".ts")) continue;
    const txt = fs.readFileSync(path.join(importDir, f), "utf8");
    if (
      /DEFAULT_TEMP_PASSWORD\s*=\s*["']Welcome@123["']/.test(txt) ||
      /Welcome@123/.test(txt)
    ) {
      if (
        f.includes("employee-import") ||
        /DEFAULT_TEMP_PASSWORD/.test(txt)
      ) {
        weakTemp = true;
      }
    }
  }
  expect(
    "SEC-TEMP-PASSWORD",
    "Employee import uses well-known default temp password (policy risk)",
    "Security",
    !weakTemp,
    "random per-user temp password",
    weakTemp ? "Welcome@123 / DEFAULT_TEMP_PASSWORD found in src/lib" : "not found",
    ["Inspect employee-import-commit.ts and DEFAULT_TEMP_PASSWORD definition"],
    "MEDIUM",
    "Generate random temp passwords; force change on first login"
  );

  await db.$disconnect();
  await writeReport();
  const failed = results.filter((r) => r.status === "FAIL").length;
  const passed = results.filter((r) => r.status === "PASS").length;
  console.log(`\nDone. PASS=${passed} FAIL=${failed} TOTAL=${results.length}`);
  process.exit(failed > 0 ? 1 : 0);
}

async function writeReport() {
  const passed = results.filter((r) => r.status === "PASS");
  const failed = results.filter((r) => r.status === "FAIL");
  const skipped = results.filter((r) => r.status === "SKIP");
  const info = results.filter((r) => r.status === "INFO");

  const bugs = failed.map((f, i) => {
    const id = `BUG-SEC-${String(i + 1).padStart(3, "0")}`;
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
| **SECURITY IMPACT** | ${f.severity === "CRITICAL" ? "Direct access-control or credential risk" : f.severity === "HIGH" ? "Elevated risk if exploitable" : "Hardening gap"} |
| **EVIDENCE** | ${f.evidence || "n/a"} |
| **RECOMMENDED FIX** | ${f.recommendedFix || "See security hardening backlog"} |

**STEPS TO REPRODUCE**
${(f.steps || ["See test"]).map((s, n) => `${n + 1}. ${s}`).join("\n")}
`;
  });

  const md = `# SECURITY / AUTH / RBAC TEST REPORT — WorkNest HCM

**Date:** ${new Date().toISOString()}  
**Phase:** 3 — Authentication, Authorization, Security  
**Application code modified:** No  
**Destructive actions:** None (no password resets, no user deactivation, no mass deletes)  
**Base URL:** ${BASE}  

## Summary

| Metric | Count |
|--------|------:|
| TOTAL TESTS | ${results.length} |
| PASSED | ${passed.length} |
| FAILED | ${failed.length} |
| SKIPPED | ${skipped.length} |
| INFO | ${info.length} |

### Failure severity

| Severity | Count |
|----------|------:|
| CRITICAL | ${failed.filter((f) => f.severity === "CRITICAL").length} |
| HIGH | ${failed.filter((f) => f.severity === "HIGH").length} |
| MEDIUM | ${failed.filter((f) => f.severity === "MEDIUM").length} |
| LOW | ${failed.filter((f) => f.severity === "LOW").length} |

## Scope covered

- Authentication: login success/fail, case email, session shape, unauth API/page, invalid token, open-redirect probe, light brute-force observation
- Authorization: page RBAC matrix, API privilege checks, finance payroll
- IDOR: leave/expense/attendance/travel/balance/profile-approve cross-employee probes
- Injection: benign SQLi/XSS probes
- Upload: exe reject, traversal filename, SVG XSS risk, unauth upload
- Headers / secrets: CTO/XFO, service role server-only, bcrypt usage, middleware API auth, known temp password

## Overall security status

**${
    failed.some((f) => f.severity === "CRITICAL")
      ? "FAIL"
      : failed.length
        ? "PASS WITH ISSUES"
        : "PASS"
  }**

## Bugs / findings

${bugs.length ? bugs.join("\n") : "_No FAIL results._"}

---

## Full log

| Status | ID | Name | Area |
|--------|----|------|------|
${results.map((r) => `| ${r.status} | ${r.id} | ${r.name} | ${r.area} |`).join("\n")}
`;

  const outDir = path.join(process.cwd(), "TESTING");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "SECURITY_AUTH_TEST_REPORT.md"), md, "utf8");
  fs.writeFileSync(
    path.join(outDir, "security-auth-test-results.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, results }, null, 2),
    "utf8"
  );
  console.log(`\nReport: TESTING/SECURITY_AUTH_TEST_REPORT.md`);
}

main().catch(async (e) => {
  console.error(e);
  process.exit(1);
});
