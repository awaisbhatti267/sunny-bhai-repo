import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const out = [];
function ok(n, d = "") {
  out.push({ pass: true });
  console.log("PASS", n, d);
}
function fail(n, d = "") {
  out.push({ pass: false });
  console.log("FAIL", n, d);
}

async function login(page, roleBtn) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: roleBtn }).click();
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(/\/dashboard/, { timeout: 90000 });
}

const browser = await chromium.launch({ headless: true });
const adminCtx = await browser.newContext();
const empCtx = await browser.newContext();
const admin = await adminCtx.newPage();
const emp = await empCtx.newPage();

try {
  await login(admin, /Super Admin/i);
  ok("Admin login");

  // Resolve employee IDs via page evaluate against employees API or prisma through a known task create
  const setup = await admin.evaluate(async () => {
    // Load new-task page data indirectly: list employees from DOM isn't available.
    // Use settings-free path: fetch employees list if API exists
    const r = await fetch("/api/employees?page=1", { cache: "no-store" }).catch(
      () => null
    );
    if (r?.ok) {
      const j = await r.json();
      const list = j.employees || j.data || j;
      if (Array.isArray(list) && list.length) {
        return { employees: list.slice(0, 5) };
      }
    }
    return { employees: null };
  });

  // Fallback: open /dashboard/tasks/new and scrape select options — better use db via script
  let assigneeId = null;
  let assignerId = null;

  if (!setup.employees) {
    // Navigate to new task and read option values is heavy; create via raw fetch after scraping from HTML
    await admin.goto(`${BASE}/dashboard/tasks/new`, { waitUntil: "networkidle" });
    const ids = await admin.evaluate(() => {
      const selects = Array.from(document.querySelectorAll("select"));
      const assigneeSelect = selects[0];
      const assignerSelect = selects[1];
      const opts = (sel) =>
        Array.from(sel?.options || [])
          .filter((o) => o.value)
          .map((o) => ({ id: o.value, label: o.textContent }));
      return {
        assignees: opts(assigneeSelect),
        assigners: opts(assignerSelect),
      };
    });
    // Prefer Ahmed-like employee not admin if possible
    const ahmed =
      ids.assignees.find((a) => /ahmed/i.test(a.label)) || ids.assignees[0];
    const adminEmp =
      ids.assigners.find((a) => /admin|system/i.test(a.label)) ||
      ids.assigners[0];
    assigneeId = ahmed?.id;
    assignerId = adminEmp?.id || ahmed?.id;
    ok("Resolved employees from form", `${ahmed?.label} / ${adminEmp?.label}`);
  }

  if (!assigneeId || !assignerId) {
    fail("Need assignee/assigner ids");
  } else {
    const created = await admin.evaluate(
      async ({ assigneeId, assignerId }) => {
        const r = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: `Submit smoke ${Date.now()}`,
            description: "Smoke submit flow",
            assigneeId,
            assignedById: assignerId,
            priority: "MEDIUM",
            category: "GENERAL",
          }),
        });
        return { status: r.status, body: await r.json() };
      },
      { assigneeId, assignerId }
    );
    if (created.status === 200 && created.body.task?.id) {
      ok("Create task", created.body.task.id);
    } else {
      fail("Create task", JSON.stringify(created));
    }

    const taskId = created.body.task?.id;
    if (taskId) {
      await login(emp, /Employee/i);
      ok("Employee login");

      // Start then submit
      await emp.goto(`${BASE}/dashboard/tasks/${taskId}`, {
        waitUntil: "networkidle",
      });
      const startBtn = emp.getByRole("button", { name: /Start Task/i });
      if (await startBtn.count()) {
        await startBtn.click();
        await emp.waitForTimeout(1500);
      }

      const submitRes = await emp.evaluate(async (id) => {
        // ensure IN_PROGRESS
        await fetch(`/api/tasks/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "IN_PROGRESS" }),
        }).catch(() => null);
        const r = await fetch(`/api/tasks/${id}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            notes: "Completed smoke work for daily cards review today.",
            linkUrl: "https://drive.google.com/file/d/smoke-test",
          }),
        });
        return { status: r.status, body: await r.json() };
      }, taskId);

      if (submitRes.status === 200) ok("Employee submit work");
      else fail("Employee submit work", JSON.stringify(submitRes));

      const daily = await admin.evaluate(async () => {
        const r = await fetch("/api/tasks/daily", { cache: "no-store" });
        return { status: r.status, body: await r.json() };
      });
      if (daily.status === 200 && daily.body.totals?.pending >= 1) {
        ok("Daily cards show pending", JSON.stringify(daily.body.totals));
      } else {
        fail("Daily cards show pending", JSON.stringify(daily));
      }

      const subId = submitRes.body.submission?.id;
      if (subId) {
        const rev = await admin.evaluate(async (id) => {
          const r = await fetch(`/api/tasks/submissions/${id}/review`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "ACCEPT" }),
          });
          return { status: r.status, body: await r.json() };
        }, subId);
        if (rev.status === 200) ok("Admin accept submission");
        else fail("Admin accept submission", JSON.stringify(rev));
      }
    }
  }
} catch (e) {
  fail("Unhandled", e instanceof Error ? e.message : String(e));
} finally {
  await browser.close();
}

const failed = out.filter((x) => !x.pass).length;
console.log("Failed:", failed);
process.exit(failed ? 1 : 0);
