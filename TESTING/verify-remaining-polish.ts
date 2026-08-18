/**
 * Verify remaining polish fixes (GET lists + schema FK/onDelete).
 *   npx ts-node --project tsconfig.seed.json TESTING/verify-remaining-polish.ts
 */
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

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

async function tryLogin(email: string, password: string) {
  const jar = new CookieJar();
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  jar.absorb(csrfRes);
  const csrfJson = (await csrfRes.json()) as { csrfToken?: string };
  if (!csrfJson.csrfToken) return { ok: false, jar };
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
  const session = await sessionRes.json();
  const ok =
    !!session?.user?.email &&
    String(session.user.email).toLowerCase() === email.toLowerCase();
  return { ok, jar };
}

async function main() {
  loadEnv();
  const db = new PrismaClient();
  console.log(`=== Verify remaining polish @ ${BASE} ===\n`);
  let fail = 0;

  const fk = await db.$queryRawUnsafe<{ exists: boolean }[]>(`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
      WHERE tc.table_name = 'PerformanceReview'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'reviewerId'
    ) AS exists
  `);
  console.log(
    fk[0]?.exists
      ? "✓ PASS REVIEWER-FK"
      : "✗ FAIL REVIEWER-FK — run prisma db push"
  );
  if (!fk[0]?.exists) fail++;

  const checks = await db.$queryRawUnsafe<{ conname: string }[]>(`
    SELECT conname FROM pg_constraint
    WHERE conname IN (
      'LeaveRequest_status_check',
      'Attendance_status_check',
      'Employee_status_check',
      'User_role_check',
      'PerformanceReview_status_check'
    )
  `);
  console.log(
    checks.length >= 5
      ? `✓ PASS STATUS-CHECKS (${checks.length})`
      : `✗ FAIL STATUS-CHECKS (${checks.length}/5)`
  );
  if (checks.length < 5) fail++;

  const hr = await tryLogin("hr@hcm.com", "Hr@123456");
  const emp = await tryLogin("ahmed@hcm.com", "Emp@123456");
  if (!hr.ok || !emp.ok) {
    console.log("✗ FAIL LOGIN", { hr: hr.ok, emp: emp.ok });
    fail++;
  } else {
    console.log("✓ PASS LOGIN");
  }

  const paths = [
    "/api/employees",
    "/api/settings",
    "/api/settings/departments",
    "/api/settings/positions",
    "/api/settings/leave-types",
    "/api/alerts",
    "/api/recruitment",
    "/api/separation",
    "/api/training",
    "/api/performance",
  ];

  for (const p of paths) {
    const hrRes = await fetch(`${BASE}${p}`, {
      headers: { Cookie: hr.jar.header() },
    });
    const okHr = hrRes.status === 200;
    console.log(
      `${okHr ? "✓" : "✗"} ${okHr ? "PASS" : "FAIL"} HR-GET ${p} → ${hrRes.status}`
    );
    if (!okHr) fail++;

    const empRes = await fetch(`${BASE}${p}`, {
      headers: { Cookie: emp.jar.header() },
    });
    const okEmp = empRes.status === 403;
    console.log(
      `${okEmp ? "✓" : "✗"} ${okEmp ? "PASS" : "FAIL"} EMP-403 ${p} → ${empRes.status}`
    );
    if (!okEmp) fail++;
  }

  // Smoke: leave create still works for employee (session employeeId)
  const me = await db.employee.findFirst({ where: { email: "ahmed@hcm.com" } });
  const lt = await db.leaveType.findFirst({
    where: { companyId: { not: null } },
  });
  await db.leaveRequest.deleteMany({
    where: { employeeId: me?.id, reason: "POLISH_SMOKE_LEAVE" },
  });
  // Far-future unique day to avoid overlap with seed/QA leaves
  const from = new Date("2035-06-16T00:00:00.000Z");
  const to = new Date("2035-06-16T00:00:00.000Z");
  const leaveRes = await fetch(`${BASE}/api/leave`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: emp.jar.header(),
    },
    body: JSON.stringify({
      leaveTypeId: lt?.id,
      fromDate: "2035-06-16",
      toDate: "2035-06-16",
      reason: "POLISH_SMOKE_LEAVE",
    }),
  });
  void from;
  void to;
  const leaveOk = leaveRes.status === 200 || leaveRes.status === 201;
  console.log(
    `${leaveOk ? "✓" : "✗"} ${leaveOk ? "PASS" : "FAIL"} LEAVE-SMOKE → ${leaveRes.status}`
  );
  if (!leaveOk) fail++;
  if (leaveOk) {
    const j = (await leaveRes.json()) as { leave?: { id?: string }; id?: string };
    const id = j.leave?.id || j.id;
    if (id) {
      await fetch(`${BASE}/api/leave/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: hr.jar.header(),
        },
        body: JSON.stringify({ status: "CANCELLED" }),
      });
    }
  }

  await db.$disconnect();
  console.log(`\nDone. FAIL=${fail}`);
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
