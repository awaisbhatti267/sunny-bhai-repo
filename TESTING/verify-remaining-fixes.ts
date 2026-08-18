/**
 * Verify remaining must/important fixes (lockout, force-pw flag, leave perf, careers, verify scripts).
 *
 *   npx ts-node --project tsconfig.seed.json TESTING/verify-remaining-fixes.ts
 */
import { PrismaClient } from "@prisma/client";
import { spawnSync } from "child_process";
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
  if (!csrfJson.csrfToken) return { ok: false, jar, session: null as any };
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
  return { ok, jar, session, status: res.status };
}

const results: { id: string; ok: boolean; detail: string }[] = [];
function check(id: string, ok: boolean, detail: string) {
  results.push({ id, ok, detail });
  console.log(`${ok ? "✓ PASS" : "✗ FAIL"} ${id} — ${detail}`);
}

async function main() {
  loadEnv();
  const db = new PrismaClient();
  console.log(`=== Verify remaining fixes @ ${BASE} ===\n`);

  // Schema field
  const hasCol = await db.$queryRawUnsafe<{ exists: boolean }[]>(`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'User' AND column_name = 'mustChangePassword'
    ) AS exists
  `);
  check(
    "MUST-CHANGE-PW-COLUMN",
    !!hasCol[0]?.exists,
    hasCol[0]?.exists
      ? "User.mustChangePassword column exists"
      : "column missing — run prisma db push"
  );

  // Careers default company
  const careers = await fetch(`${BASE}/api/careers/jobs`);
  const careersJson = await careers.json().catch(() => ({}));
  check(
    "CAREERS-DEFAULT",
    careers.status === 200,
    `GET /api/careers/jobs (no query) → HTTP ${careers.status}`
  );

  // Leave balance latency (5 samples)
  const empLogin = await tryLogin("ahmed@hcm.com", "Emp@123456");
  check("LOGIN-EMP", empLogin.ok, empLogin.ok ? "ok" : "login failed");
  if (empLogin.ok) {
    const emp = await db.employee.findFirst({
      where: { email: "ahmed@hcm.com" },
    });
    const lt = await db.leaveType.findFirst();
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t0 = Date.now();
      await fetch(
        `${BASE}/api/leave/balance?employeeId=${emp!.id}&leaveTypeId=${lt!.id}`,
        { headers: { Cookie: empLogin.jar.header() } }
      );
      times.push(Date.now() - t0);
    }
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    check(
      "LEAVE-BALANCE-PERF",
      avg < 8000,
      `avg=${Math.round(avg)}ms samples=${times.join(",")}`
    );
  }

  // Rate limit on throwaway email only (never lock demo accounts in this verifier)
  const probe = `lockout-probe-${Date.now()}@example.com`;
  for (let i = 0; i < 5; i++) {
    await tryLogin(probe, "WrongPass999!");
  }
  const statusRes = await fetch(
    `${BASE}/api/auth/login-status?email=${encodeURIComponent(probe)}`
  );
  const statusJson = (await statusRes.json().catch(() => ({}))) as {
    locked?: boolean;
    retryAfterSec?: number;
  };
  check(
    "LOGIN-LOCKOUT",
    statusRes.status === 200 && statusJson.locked === true,
    `login-status locked=${statusJson.locked} retry=${statusJson.retryAfterSec}`
  );

  const recovered = await tryLogin("ahmed@hcm.com", "Emp@123456");
  check(
    "LOGIN-RECOVER",
    recovered.ok,
    recovered.ok ? "ahmed login still works" : "ahmed login failed"
  );

  // verify:phase6
  const p6 = spawnSync("npm", ["run", "verify:phase6"], {
    cwd: process.cwd(),
    encoding: "utf8",
    shell: true,
    timeout: 60_000,
  });
  check(
    "VERIFY-PHASE6",
    p6.status === 0,
    `exit=${p6.status} ${(p6.stdout || p6.stderr || "").slice(-200)}`
  );

  await db.$disconnect();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nDone. PASS=${results.length - failed} FAIL=${failed}`);
  // careersJson unused - silence
  void careersJson;
  void probe;
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
