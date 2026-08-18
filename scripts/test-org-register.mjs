/**
 * End-to-end: Login → Register org → create → login → smoke key pages/APIs
 */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const stamp = Date.now();
const companyEmail = `hr+e2e${stamp}@devarionsolution.com`;
const adminEmail = `admin+e2e${stamp}@devarionsolution.com`;
const adminPassword = "TestOrg@123";
const companyName = `E2E Org ${stamp}`;

const results = [];
function ok(name, detail = "") {
  results.push({ name, pass: true, detail });
  console.log(`PASS  ${name}${detail ? " — " + detail : ""}`);
}
function fail(name, detail = "") {
  results.push({ name, pass: false, detail });
  console.log(`FAIL  ${name}${detail ? " — " + detail : ""}`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(45000);

  try {
    // 1) Login page + register link
    await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
    const regLink = page.getByRole("link", { name: /Register your organization/i });
    if (await regLink.count()) {
      ok("Login shows Register your organization link");
      await regLink.click();
    } else {
      fail("Login shows Register your organization link", "link not found");
      await page.goto(`${BASE}/register`);
    }

    await page.waitForURL(/\/register/);
    ok("Navigated to /register");

    // Step 1 — Company Info
    await page.getByPlaceholder("Acme Corporation").fill(companyName);
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.waitForTimeout(300);

    // Step 2 — Contact Details
    const companyEmailInput = page.locator('input[type="email"]').first();
    await companyEmailInput.fill(companyEmail);
    await page.getByPlaceholder("+92 21 1234 5678").fill("+92 21 5555 0101");
    await page.getByPlaceholder("https://yourcompany.com").fill("https://devarionsolution.com");
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.waitForTimeout(300);

    // Step 3 — Admin
    await page.getByPlaceholder("John Smith").fill("Sunny Wazeer E2E");
    await page.getByPlaceholder("admin@yourcompany.com").fill(adminEmail);
    await page.getByPlaceholder("Min. 8 characters").fill(adminPassword);
    await page.getByPlaceholder("Repeat password").fill(adminPassword);

    const [regResponse] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/register") && r.request().method() === "POST"),
      page.getByRole("button", { name: /Create Organization/i }).click(),
    ]);

    const regStatus = regResponse.status();
    let regBody = {};
    try {
      regBody = await regResponse.json();
    } catch {
      /* ignore */
    }

    if (regStatus === 200 && regBody.success) {
      ok("POST /api/register", `companyId=${regBody.companyId}`);
    } else {
      fail("POST /api/register", `status=${regStatus} body=${JSON.stringify(regBody)}`);
    }

    // Expect auto-login → dashboard
    try {
      await page.waitForURL(/\/dashboard/, { timeout: 60000 });
      ok("Auto-login to dashboard after register", page.url());
    } catch {
      fail("Auto-login to dashboard after register", `ended at ${page.url()}`);
      // Try manual login
      await page.goto(`${BASE}/login`);
      await page.fill('input[type="email"]', adminEmail);
      await page.fill('input[type="password"]', adminPassword);
      await page.getByRole("button", { name: /sign in|log in|login/i }).first().click();
      try {
        await page.waitForURL(/\/dashboard/, { timeout: 45000 });
        ok("Manual login with new admin", page.url());
      } catch (e) {
        fail("Manual login with new admin", String(e));
      }
    }

    // Smoke-check key modules while logged in
    const routes = [
      "/dashboard",
      "/dashboard/employees",
      "/dashboard/attendance",
      "/dashboard/leave",
      "/dashboard/community",
      "/dashboard/settings",
      "/dashboard/helpdesk",
    ];

    for (const path of routes) {
      const res = await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
      const status = res?.status() ?? 0;
      const url = page.url();
      if (status >= 200 && status < 400 && url.includes(path.split("?")[0].replace(/\/$/, "")) || url.includes("/dashboard")) {
        if (url.includes("/login")) {
          fail(`Open ${path}`, "redirected to login");
        } else {
          ok(`Open ${path}`, `HTTP ${status}`);
        }
      } else {
        fail(`Open ${path}`, `HTTP ${status} url=${url}`);
      }
    }

    // API: community messages as new admin
    const apiRes = await page.evaluate(async () => {
      const r = await fetch("/api/community/messages?limit=5", { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      return { status: r.status, ok: r.ok, keys: Object.keys(j) };
    });
    if (apiRes.ok) ok("GET /api/community/messages as new admin", JSON.stringify(apiRes));
    else fail("GET /api/community/messages as new admin", JSON.stringify(apiRes));

    // Post a community message
    const postRes = await page.evaluate(async () => {
      const r = await fetch("/api/community/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: "Hello from new org E2E test" }),
      });
      const j = await r.json().catch(() => ({}));
      return { status: r.status, success: j.success, error: j.error };
    });
    if (postRes.status === 200 && postRes.success)
      ok("POST community message in new org");
    else fail("POST community message in new org", JSON.stringify(postRes));

  } catch (err) {
    fail("Unhandled test error", err instanceof Error ? err.message : String(err));
  } finally {
    await browser.close();
  }

  console.log("\n========== SUMMARY ==========");
  console.log(`Company: ${companyName}`);
  console.log(`Admin:   ${adminEmail} / ${adminPassword}`);
  console.log(`Company email: ${companyEmail}`);
  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`Passed: ${passed}  Failed: ${failed}`);
  for (const r of results.filter((x) => !x.pass)) {
    console.log(`  ✗ ${r.name}: ${r.detail}`);
  }
  process.exit(failed ? 1 : 0);
}

main();
