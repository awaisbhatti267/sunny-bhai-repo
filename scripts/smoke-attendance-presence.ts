/**
 * Smoke: presence pauses when heartbeats stop; refresh shows correct active time.
 */
import { PrismaClient } from "@prisma/client";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

class CookieJar {
  private map = new Map<string, string>();
  absorb(res: Response) {
    const anyHeaders = res.headers as Headers & { getSetCookie?: () => string[] };
    const list =
      typeof anyHeaders.getSetCookie === "function"
        ? anyHeaders.getSetCookie()
        : [];
    const single = res.headers.get("set-cookie");
    for (const raw of list.length ? list : single ? [single] : []) {
      const part = raw.split(";")[0];
      const eq = part.indexOf("=");
      if (eq >= 0) this.map.set(part.slice(0, eq), part.slice(eq + 1));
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
  const csrf = (await csrfRes.json()).csrfToken as string;
  const body = new URLSearchParams({
    csrfToken: csrf,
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
  return jar;
}

async function api(
  jar: CookieJar,
  path: string,
  opts: { method?: string; body?: string } = {}
) {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method || "GET",
    headers: {
      Cookie: jar.header(),
      ...(opts.body ? { "Content-Type": "application/json" } : {}),
    },
    body: opts.body,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function main() {
  const db = new PrismaClient();
  try {
    const user = await db.user.findUnique({
      where: { email: "hr@hcm.com" },
      select: { id: true, companyId: true, employee: { select: { id: true } } },
    });
    assert(!!user?.employee?.id, "hr employee missing");
    const employeeId = user!.employee!.id;
    const companyId = user!.companyId!;
    const day = new Date();
    day.setHours(0, 0, 0, 0);

    await db.attendancePresenceSegment.deleteMany({
      where: { employeeId, startedAt: { gte: day } },
    });
    await db.attendance.deleteMany({ where: { employeeId, date: day } });

    const jar = await login("hr@hcm.com", "Hr@123456");
    const time = `${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`;
    const cin = await api(jar, "/api/attendance", {
      method: "POST",
      body: JSON.stringify({
        employeeId,
        date: todayLocal(),
        checkIn: time,
        status: "PRESENT",
      }),
    });
    assert(cin.status === 200, `check-in ${cin.status} ${JSON.stringify(cin.json)}`);

    const hb1 = await api(jar, "/api/attendance/presence/heartbeat", {
      method: "POST",
      body: JSON.stringify({ idleMs: 1000 }),
    });
    assert(hb1.status === 200, `hb1 ${hb1.status}`);
    assert(hb1.json.tracking === true, "should be tracking");
    const active1 = hb1.json.activeSeconds as number;
    console.log("after heartbeat active", active1);

    // Simulate laptop sleep: backdate lastHeartbeat + leave OPEN; GET today finalizes
    await db.attendancePresenceSegment.updateMany({
      where: { employeeId, status: "OPEN" },
      data: {
        lastHeartbeatAt: new Date(Date.now() - 5 * 60 * 1000),
        startedAt: new Date(Date.now() - 8 * 60 * 1000),
      },
    });

    const today = await api(jar, "/api/attendance/presence/today");
    assert(today.status === 200, "today");
    console.log("after sleep simulate", {
      tracking: today.json.tracking,
      paused: today.json.paused,
      activeSeconds: today.json.activeSeconds,
      segments: today.json.segments?.length,
    });
    assert(today.json.paused === true, "should be paused after missed heartbeat");
    assert(today.json.tracking === false, "not tracking while paused");
    // ~3 minutes of active before "sleep" (8min start to 5min ago last beat)
    assert(
      today.json.activeSeconds >= 170 && today.json.activeSeconds <= 200,
      `active ~180s got ${today.json.activeSeconds}`
    );

    // Resume after "30 min" — new heartbeat starts new segment; prior active preserved
    const hb2 = await api(jar, "/api/attendance/presence/heartbeat", {
      method: "POST",
      body: JSON.stringify({ idleMs: 500 }),
    });
    assert(hb2.status === 200, "hb2");
    assert(hb2.json.tracking === true, "tracking after resume");
    assert(
      hb2.json.activeSeconds >= today.json.activeSeconds,
      "active should not reset on refresh/resume"
    );
    console.log("after resume", hb2.json.activeSeconds, "segments", hb2.json.segments?.length);

    const openCount = await db.attendancePresenceSegment.count({
      where: { employeeId, status: "OPEN" },
    });
    const closedCount = await db.attendancePresenceSegment.count({
      where: { employeeId, status: "CLOSED", startedAt: { gte: day } },
    });
    assert(openCount === 1, "one open segment after resume");
    assert(closedCount >= 1, "at least one closed sleep segment");

    console.log("ALL PRESENCE SMOKE PASSED", { companyId, employeeId });
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
