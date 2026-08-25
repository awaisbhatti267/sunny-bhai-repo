/**
 * Verify HIGH bug fixes from FINAL_QA_REPORT.
 *
 *   npx ts-node --project tsconfig.seed.json TESTING/verify-high-bug-fixes.ts
 */
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

type R = { id: string; ok: boolean; detail: string };
const results: R[] = [];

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
}

async function login(email: string, password: string) {
  const jar = new CookieJar();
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
  const session = (await sessionRes.json()) as { user?: { email?: string } };
  if (session?.user?.email?.toLowerCase() !== email.toLowerCase()) return null;
  return jar;
}

async function api(jar: CookieJar, pathName: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${pathName}`, {
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      Cookie: jar.header(),
      ...(init?.headers || {}),
    },
    redirect: "manual",
  });
  jar.absorb(res);
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* */
  }
  return { status: res.status, json, text: text.slice(0, 300) };
}

function check(id: string, ok: boolean, detail: string) {
  results.push({ id, ok, detail });
  console.log(`${ok ? "✓ PASS" : "✗ FAIL"} ${id} — ${detail}`);
}

async function main() {
  loadEnv();
  const db = new PrismaClient();
  console.log(`=== Verify HIGH bug fixes @ ${BASE} ===\n`);

  // BUG-FINAL-001 SVG rejected
  const emp = await login("ahmed@hcm.com", "Emp@123456");
  if (!emp) {
    check("LOGIN", false, "employee login failed");
    process.exit(1);
  }
  check("LOGIN", true, "employee ok");

  const svg = new Blob(
    [
      `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`,
    ],
    { type: "image/svg+xml" }
  );
  const fd = new FormData();
  fd.append("file", svg, "xss.svg");
  fd.append("type", "avatar");
  const up = await fetch(`${BASE}/api/upload`, {
    method: "POST",
    headers: { Cookie: emp.header() },
    body: fd,
    redirect: "manual",
  });
  const upText = await up.text();
  check(
    "BUG-FINAL-001-SVG",
    up.status === 400 && /svg|raster|image/i.test(upText),
    `avatar SVG → HTTP ${up.status} ${upText.slice(0, 120)}`
  );

  // BUG-FINAL-004 ESS expense without employeeId
  const exp = await api(emp, "/api/expense", {
    method: "POST",
    body: JSON.stringify({
      title: "HIGHFIX expense",
      amount: 12.5,
      category: "TRAVEL",
    }),
  });
  check(
    "BUG-FINAL-004-EXPENSE",
    exp.status === 200 || exp.status === 201,
    `expense without employeeId → HTTP ${exp.status} ${JSON.stringify(exp.json)?.slice(0, 140)}`
  );

  const travel = await api(emp, "/api/travel", {
    method: "POST",
    body: JSON.stringify({
      destination: "Lahore",
      departureDate: "2099-06-01",
      returnDate: "2099-06-03",
      purpose: "HIGHFIX",
    }),
  });
  check(
    "BUG-FINAL-004-TRAVEL",
    travel.status === 200 || travel.status === 201,
    `travel without employeeId → HTTP ${travel.status}`
  );

  const ticket = await api(emp, "/api/tickets", {
    method: "POST",
    body: JSON.stringify({
      category: "IT",
      title: "HIGHFIX ticket",
      description: "Testing ESS self-scope without employeeId in body",
    }),
  });
  check(
    "BUG-FINAL-004-TICKET",
    ticket.status === 200 || ticket.status === 201,
    `ticket without employeeId → HTTP ${ticket.status}`
  );

  // BUG-FINAL-006 leave reason max length
  const big = "x".repeat(2500);
  const leaveType = await db.leaveType.findFirst();
  const ahmed = await db.employee.findFirst({
    where: { email: "ahmed@hcm.com" },
  });
  const leaveBig = await api(emp, "/api/leave", {
    method: "POST",
    body: JSON.stringify({
      leaveTypeId: leaveType?.id,
      fromDate: "2099-08-01",
      toDate: "2099-08-02",
      reason: big,
    }),
  });
  check(
    "BUG-FINAL-006-LEAVE-LEN",
    [400, 422].includes(leaveBig.status),
    `2.5k reason → HTTP ${leaveBig.status} (expect 400/422)`
  );

  // BUG-FINAL-005 no shared default password in source
  const libDir = path.join(process.cwd(), "src", "lib");
  let foundDefault = false;
  for (const f of fs.readdirSync(libDir)) {
    if (!f.endsWith(".ts")) continue;
    const txt = fs.readFileSync(path.join(libDir, f), "utf8");
    if (/Welcome@123/.test(txt) || /DEFAULT_TEMP_PASSWORD\s*=/.test(txt)) {
      foundDefault = true;
    }
  }
  check(
    "BUG-FINAL-005-TEMP-PW",
    !foundDefault &&
      fs.existsSync(path.join(libDir, "temp-password.ts")),
    foundDefault
      ? "Welcome@123 / DEFAULT_TEMP_PASSWORD still in src/lib"
      : "generateTempPassword helper present; no shared default in src/lib"
  );

  // BUG-FINAL-002 companyId columns exist + new leave stamps companyId
  const cols = await db.$queryRawUnsafe<
    { table_name: string; column_name: string }[]
  >(`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND column_name = 'companyId'
      AND table_name IN (
        'Employee','LeaveRequest','Attendance','ExpenseClaim','Ticket',
        'TravelRequest','PayrollRecord','PerformanceReview','HRLetter','Task'
      )
  `);
  const tables = new Set(cols.map((c) => c.table_name));
  const need = [
    "Employee",
    "LeaveRequest",
    "Attendance",
    "ExpenseClaim",
    "Ticket",
    "TravelRequest",
    "PayrollRecord",
    "PerformanceReview",
    "HRLetter",
    "Task",
  ];
  const missing = need.filter((t) => !tables.has(t));
  check(
    "BUG-FINAL-002-COLUMNS",
    missing.length === 0,
    missing.length
      ? `missing companyId on: ${missing.join(", ")}`
      : "companyId column present on all core tables"
  );

  // create a short leave and verify companyId stamped
  if (leaveType && ahmed) {
    const from = new Date();
    from.setUTCDate(from.getUTCDate() + 120);
    from.setUTCHours(0, 0, 0, 0);
    const to = new Date(from);
    to.setUTCDate(to.getUTCDate() + 1);
    const leaveOk = await api(emp, "/api/leave", {
      method: "POST",
      body: JSON.stringify({
        leaveTypeId: leaveType.id,
        fromDate: from.toISOString().slice(0, 10),
        toDate: to.toISOString().slice(0, 10),
        reason: "HIGHFIX companyId stamp check",
      }),
    });
    const leaveId = leaveOk.json?.leave?.id as string | undefined;
    if (leaveOk.status === 200 && leaveId) {
      const row = await db.leaveRequest.findUnique({ where: { id: leaveId } });
      check(
        "BUG-FINAL-002-STAMP",
        !!row?.companyId,
        row?.companyId
          ? `LeaveRequest.companyId=${row.companyId}`
          : "Leave created but companyId null (run backfill + ensure create stamps)"
      );
      if (exp.json?.claim?.id) {
        const claim = await db.expenseClaim.findUnique({
          where: { id: exp.json.claim.id },
        });
        check(
          "BUG-FINAL-002-EXPENSE-STAMP",
          !!claim?.companyId,
          claim?.companyId
            ? `ExpenseClaim.companyId=${claim.companyId}`
            : "expense companyId null"
        );
      }
    } else {
      check(
        "BUG-FINAL-002-STAMP",
        false,
        `could not create leave for stamp check: HTTP ${leaveOk.status}`
      );
    }
  }

  // BUG-FINAL-003 migrations directory
  const migDir = path.join(process.cwd(), "prisma", "migrations");
  const hasMig =
    fs.existsSync(migDir) &&
    fs.readdirSync(migDir).some((d) =>
      fs.existsSync(path.join(migDir, d, "migration.sql"))
    );
  check(
    "BUG-FINAL-003-MIGRATE",
    hasMig,
    hasMig
      ? "prisma/migrations with SQL present"
      : "prisma/migrations missing — will create baseline"
  );

  await db.$disconnect();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nDone. PASS=${results.length - failed} FAIL=${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
