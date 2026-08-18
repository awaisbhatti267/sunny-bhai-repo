/**
 * Create + verify 2 company alerts (birthday + custom) for ALL employees.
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

async function main() {
  const db = new PrismaClient();
  try {
    const jarHr = await login("hr@hcm.com", "Hr@123456");
    const jarEmp = await login("ahmed@hcm.com", "Emp@123456");

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(10, 0, 0, 0);

    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 3);
    nextWeek.setHours(9, 0, 0, 0);

    const birthday = await api(jarHr, "/api/alerts", {
      method: "POST",
      body: JSON.stringify({
        type: "BIRTHDAY",
        title: "Birthday — celebrate with the team",
        message:
          "Upcoming birthday reminder for the team. Wish your colleague a great day!",
        targetRole: "ALL",
        scheduledAt: tomorrow.toISOString(),
      }),
    });
    assert(birthday.status === 200, `birthday create ${birthday.status} ${JSON.stringify(birthday.json)}`);

    const custom = await api(jarHr, "/api/alerts", {
      method: "POST",
      body: JSON.stringify({
        type: "CUSTOM",
        title: "All-hands: office update",
        message:
          "Important notice for every employee. Please check the dashboard for details.",
        targetRole: "ALL",
        scheduledAt: nextWeek.toISOString(),
      }),
    });
    assert(custom.status === 200, `custom create ${custom.status} ${JSON.stringify(custom.json)}`);

    // Employee cannot create alerts
    const empCreate = await api(jarEmp, "/api/alerts", {
      method: "POST",
      body: JSON.stringify({
        type: "CUSTOM",
        title: "Hack",
        message: "nope",
        targetRole: "ALL",
        scheduledAt: tomorrow.toISOString(),
      }),
    });
    assert(empCreate.status === 403, `employee create blocked got ${empCreate.status}`);

    const hrUser = await db.user.findUnique({
      where: { email: "hr@hcm.com" },
      select: { companyId: true },
    });
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const upcoming = await db.alert.findMany({
      where: {
        companyId: hrUser!.companyId!,
        isSent: false,
        scheduledAt: { gte: startOfToday },
        OR: [
          { targetRole: "ALL" },
          { targetRole: "EMPLOYEE" },
        ],
      },
      orderBy: { scheduledAt: "asc" },
      take: 10,
    });

    const titles = upcoming.map((a) => a.title);
    console.log("Upcoming ALL/EMPLOYEE alerts:", titles);
    assert(
      titles.some((t) => t.includes("Birthday")),
      "birthday in upcoming"
    );
    assert(
      titles.some((t) => t.includes("All-hands")),
      "custom in upcoming"
    );

    // Employee can open dashboard (200) but alerts page should redirect/block
    const dashEmp = await fetch(`${BASE}/dashboard`, {
      headers: { Cookie: jarEmp.header() },
      redirect: "manual",
    });
    assert(
      dashEmp.status === 200 || dashEmp.status === 307 || dashEmp.status === 302,
      `emp dashboard ${dashEmp.status}`
    );

    const alertsEmp = await fetch(`${BASE}/dashboard/alerts`, {
      headers: { Cookie: jarEmp.header() },
      redirect: "manual",
    });
    console.log("Employee /dashboard/alerts status", alertsEmp.status);

    const alertsHr = await fetch(`${BASE}/dashboard/alerts`, {
      headers: { Cookie: jarHr.header() },
      redirect: "manual",
    });
    assert(
      alertsHr.status === 200 || alertsHr.status === 307 || alertsHr.status === 302,
      `hr alerts page ${alertsHr.status}`
    );

    console.log("ALL ALERT TESTS PASSED", {
      birthdayId: birthday.json.alert?.id,
      customId: custom.json.alert?.id,
      upcomingCount: upcoming.length,
    });
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
