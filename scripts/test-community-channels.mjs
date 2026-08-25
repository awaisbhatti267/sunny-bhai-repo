import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const results = [];
function ok(n, d = "") {
  results.push({ pass: true });
  console.log("PASS", n, d);
}
function fail(n, d = "") {
  results.push({ pass: false });
  console.log("FAIL", n, d);
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
page.setDefaultTimeout(90000);

try {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Super Admin/i }).click();
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(/\/dashboard/, { timeout: 90000 });
  ok("Admin login");

  await page.goto(`${BASE}/dashboard/community`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  if (await page.getByRole("heading", { name: "Channels" }).count())
    ok("Channels UI");
  else fail("Channels UI");

  const list = await page.evaluate(async () => {
    const r = await fetch("/api/community/channels", { cache: "no-store" });
    return { status: r.status, body: await r.json() };
  });
  if (list.status === 200 && list.body.canCreate) ok("canCreate true");
  else fail("canCreate", JSON.stringify(list.body));

  const general = list.body.channels?.find((c) => c.slug === "general");
  const dept = list.body.channels?.find((c) => c.type === "DEPARTMENT");
  if (general?.joined) ok("#general joined");
  else fail("#general joined", JSON.stringify(general));
  if (dept) ok("dept channel", dept.name);
  else fail("dept channel");

  const name = `smoke-${Date.now().toString(36)}`;
  const created = await page.evaluate(async (channelName) => {
    const r = await fetch("/api/community/channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: channelName, description: "smoke" }),
    });
    return { status: r.status, body: await r.json() };
  }, name);
  if (created.status === 200) ok("create channel", created.body.channel?.slug);
  else fail("create channel", JSON.stringify(created));

  const id = created.body.channel?.id || general?.id;
  const msg = await page.evaluate(async (channelId) => {
    const r = await fetch(`/api/community/channels/${channelId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: "channel smoke hello" }),
    });
    return { status: r.status, body: await r.json() };
  }, id);
  if (msg.status === 200) ok("post message");
  else fail("post message", JSON.stringify(msg));

  if (dept && !dept.joined) {
    const join = await page.evaluate(async (channelId) => {
      const r = await fetch(`/api/community/channels/${channelId}/join`, {
        method: "POST",
      });
      return r.status;
    }, dept.id);
    if (join === 200) ok("join dept");
    else fail("join dept", String(join));
  } else ok("join dept", "skip");
} catch (e) {
  fail("Unhandled", e instanceof Error ? e.message : String(e));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.pass).length;
console.log("Failed:", failed);
process.exit(failed ? 1 : 0);
