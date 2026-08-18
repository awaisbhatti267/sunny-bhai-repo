/**
 * Smoke: bulk employee import parse + commit (small batch).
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

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

async function main() {
  const db = new PrismaClient();
  const stamp = Date.now().toString(36);
  const emails = [
    `import.one.${stamp}@example.com`,
    `import.two.${stamp}@example.com`,
  ];

  try {
    const jar = await login("hr@hcm.com", "Hr@123456");

    const tpl = await fetch(`${BASE}/api/employees/import/template?format=csv`, {
      headers: { Cookie: jar.header() },
    });
    assert(tpl.status === 200, `template ${tpl.status}`);
    const tplText = await tpl.text();
    assert(tplText.includes("email"), "template has email");

    const csv = [
      "email,firstName,lastName,department,position,joiningDate,phone",
      `${emails[0]},Import,One,Engineering,QA Engineer,2024-06-01,03001111111`,
      `${emails[1]},Import,Two,Engineering,QA Engineer,2024-06-02,03002222222`,
      `bad-email,Bad,Row,Engineering,QA Engineer,2024-06-03,`,
    ].join("\n");

    const fd = new FormData();
    fd.append(
      "file",
      new Blob([csv], { type: "text/csv" }),
      "employees.csv"
    );

    const parseRes = await fetch(`${BASE}/api/employees/import/parse`, {
      method: "POST",
      headers: { Cookie: jar.header() },
      body: fd,
    });
    const parsed = await parseRes.json();
    assert(parseRes.status === 200, `parse ${parseRes.status} ${JSON.stringify(parsed)}`);
    assert(parsed.okCount === 2, `okCount ${parsed.okCount}`);
    assert(parsed.errorCount >= 1, "expect bad row");

    const valid = (parsed.rows as { ok: boolean }[]).filter((r) => r.ok);
    const commitRes = await fetch(`${BASE}/api/employees/import/commit`, {
      method: "POST",
      headers: {
        Cookie: jar.header(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ rows: valid }),
    });
    const committed = await commitRes.json();
    assert(
      commitRes.status === 200,
      `commit ${commitRes.status} ${JSON.stringify(committed)}`
    );
    assert(committed.created === 2, `created ${committed.created}`);

    const found = await db.employee.count({
      where: { email: { in: emails } },
    });
    assert(found === 2, `db found ${found}`);

    console.log("IMPORT SMOKE PASSED", {
      created: committed.created,
      emails,
      tempPassword: committed.temporaryPassword,
    });
  } finally {
    await db.employee.deleteMany({ where: { email: { in: emails } } });
    await db.user.deleteMany({ where: { email: { in: emails } } });
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
