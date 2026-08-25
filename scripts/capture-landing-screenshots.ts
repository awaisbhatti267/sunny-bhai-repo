/**
 * Capture landing page screenshots from a running dev server.
 * Run: npx ts-node --project tsconfig.seed.json scripts/capture-landing-screenshots.ts
 * Requires: npm run dev on http://localhost:3000
 */
import { chromium } from "playwright";
import { mkdirSync } from "fs";
import { resolve } from "path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = resolve(process.cwd(), "public/images/screenshots");

const ROUTES: { name: string; path: string; waitMs?: number }[] = [
  { name: "dashboard", path: "/dashboard", waitMs: 2500 },
  { name: "attendance", path: "/dashboard/attendance", waitMs: 2000 },
  { name: "payroll", path: "/dashboard/payroll", waitMs: 2000 },
  { name: "tasks", path: "/dashboard/tasks", waitMs: 2000 },
  { name: "leave", path: "/dashboard/leave", waitMs: 2000 },
];

async function main() {
  mkdirSync(OUT, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', "admin@hcm.com");
  await page.fill('input[type="password"]', "Admin@123");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/, { timeout: 30000 }).catch(() => {
    console.warn("Login redirect slow — continuing anyway");
  });
  await page.waitForTimeout(1500);

  for (const route of ROUTES) {
    try {
      await page.goto(`${BASE}${route.path}`, {
        waitUntil: "domcontentloaded",
        timeout: 45000,
      });
      await page.waitForTimeout(route.waitMs ?? 2000);
      const file = resolve(OUT, `${route.name}.png`);
      await page.screenshot({ path: file, fullPage: false });
      console.log(`OK ${route.name} -> ${file}`);
    } catch (e) {
      console.error(`FAIL ${route.name}:`, e);
    }
  }

  await browser.close();
  console.log("Done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
