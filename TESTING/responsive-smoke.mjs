/**
 * Viewport smoke: Auth.js cookie login + key pages at multiple widths.
 *   node TESTING/responsive-smoke.mjs
 */
import { chromium } from "playwright";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const WIDTHS = [320, 375, 414, 768, 1024, 1280, 1440, 1920];
const PATHS = [
  "/dashboard",
  "/dashboard/employees",
  "/dashboard/leave",
  "/dashboard/attendance",
  "/dashboard/payroll",
  "/dashboard/reports",
  "/dashboard/settings",
];

async function loginViaAuthJs(context) {
  const jar = await context.request.get(`${BASE}/api/auth/csrf`);
  const csrfJson = await jar.json();
  const csrf = csrfJson.csrfToken;
  if (!csrf) throw new Error("no csrf");
  const cookies = await context.cookies();
  const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  const body = new URLSearchParams({
    csrfToken: csrf,
    email: "hr@hcm.com",
    password: "Hr@123456",
    callbackUrl: `${BASE}/dashboard`,
    json: "true",
  });
  await context.request.post(`${BASE}/api/auth/callback/credentials`, {
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookieHeader,
    },
    data: body.toString(),
    maxRedirects: 0,
  });
}

async function checkPage(page, path, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForSelector("main", { timeout: 60000 });
  await page.waitForSelector("#app-sidebar, [aria-label='Open navigation']", {
    timeout: 60000,
  });
  await page.waitForTimeout(400);

  const metrics = await page.evaluate(() => {
    const scrollW = Math.max(
      document.documentElement.scrollWidth,
      document.body?.scrollWidth || 0
    );
    const clientW = document.documentElement.clientWidth;
    const menuBtn = document.querySelector('[aria-label="Open navigation"]');
    const menuVisible =
      !!menuBtn && window.getComputedStyle(menuBtn).display !== "none";
    const sidebar = document.getElementById("app-sidebar");
    let sidebarInFlow = false;
    if (sidebar) {
      const r = sidebar.getBoundingClientRect();
      const style = window.getComputedStyle(sidebar);
      sidebarInFlow =
        style.visibility !== "hidden" &&
        r.width > 40 &&
        r.left >= -2 &&
        r.left < 80;
    }
    return {
      overflowX: scrollW > clientW + 4,
      scrollW,
      clientW,
      hasMenu: menuVisible,
      sidebarInFlow,
      url: location.pathname,
    };
  });

  return metrics;
}

const results = [];
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext();
const page = await context.newPage();

try {
  // Login page overflow checks
  for (const width of [320, 375, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded", timeout: 60000 });
    const m = await page.evaluate(() => {
      const scrollW = document.documentElement.scrollWidth;
      const clientW = document.documentElement.clientWidth;
      return { overflowX: scrollW > clientW + 4, scrollW, clientW };
    });
    const ok = !m.overflowX;
    results.push({ width, path: "/login", ok, ...m });
    console.log(`${ok ? "PASS" : "FAIL"} ${width}px /login overflow=${m.overflowX}`);
  }

  await loginViaAuthJs(context);
  // refresh page with cookies
  await page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForTimeout(1000);

  for (const width of WIDTHS) {
    for (const path of PATHS) {
      try {
        const m = await checkPage(page, path, width);
        const onLogin = m.url.includes("/login");
        const ok =
          !onLogin &&
          !m.overflowX &&
          (width < 1024 ? m.hasMenu && !m.sidebarInFlow : m.sidebarInFlow);
        results.push({ width, path, ok, ...m });
        console.log(
          `${ok ? "PASS" : "FAIL"} ${width}px ${path} overflow=${m.overflowX} menu=${m.hasMenu} sidebar=${m.sidebarInFlow} url=${m.url}`
        );
      } catch (e) {
        results.push({ width, path, ok: false, error: String(e) });
        console.log(`FAIL ${width}px ${path} error=${e.message || e}`);
      }
    }
  }
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\nDone. PASS=${results.length - failed} FAIL=${failed}`);
process.exit(failed > 0 ? 1 : 0);
