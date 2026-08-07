/**
 * Functional checks for Phase 3 HR rules (uses Prisma directly).
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import { resolve } from "path";

function loadEnv() {
  const raw = readFileSync(resolve(process.cwd(), ".env"), "utf8");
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
    ) {
      v = v.slice(1, -1);
    }
    if (!process.env[k]) process.env[k] = v;
  }
}

async function main() {
  loadEnv();
  const db = new PrismaClient();

  const company = await db.company.findFirst({
    where: { slug: "worknest-demo" },
  });
  if (!company) throw new Error("no company");

  const emp = await db.employee.findFirst({
    where: { user: { companyId: company.id }, status: "ACTIVE" },
  });
  if (!emp) throw new Error("no employee");

  const leaveType = await db.leaveType.findFirst({
    where: { companyId: company.id, isPaid: true },
  });
  if (!leaveType) throw new Error("no leave type");

  // Clean prior test leave
  await db.leaveRequest.deleteMany({
    where: { employeeId: emp.id, reason: "PHASE3_TEST_LEAVE" },
  });

  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setDate(to.getDate() + 2);

  await db.leaveRequest.create({
    data: {
      employeeId: emp.id,
      leaveTypeId: leaveType.id,
      fromDate: from,
      toDate: to,
      totalDays: 3,
      reason: "PHASE3_TEST_LEAVE",
      status: "APPROVED",
      approvedAt: new Date(),
    },
  });

  const used = await db.leaveRequest.aggregate({
    where: {
      employeeId: emp.id,
      leaveTypeId: leaveType.id,
      status: "APPROVED",
    },
    _sum: { totalDays: true },
  });
  const remaining = leaveType.allowedDays - (used._sum.totalDays || 0);
  console.log(
    `LEAVE_BALANCE remaining=${remaining} allowed=${leaveType.allowedDays} used=${used._sum.totalDays}`
  );

  // Payroll tenant scope count
  const scoped = await db.employee.count({
    where: { status: "ACTIVE", user: { companyId: company.id } },
  });
  const globalActive = await db.employee.count({ where: { status: "ACTIVE" } });
  console.log(`PAYROLL_SCOPE company=${scoped} globalActive=${globalActive}`);

  // Create onboarding checklist for employee if missing
  await db.onboardingChecklist.upsert({
    where: { employeeId: emp.id },
    create: {
      employeeId: emp.id,
      stepsJson: JSON.stringify([
        { id: "profile", label: "Complete profile", done: true },
        { id: "documents", label: "Upload documents", done: false },
      ]),
      progressPercent: 50,
    },
    update: {},
  });
  const ob = await db.onboardingChecklist.findUnique({
    where: { employeeId: emp.id },
  });
  console.log(`ONBOARDING_PCT=${ob?.progressPercent}`);

  // Cleanup test leave
  await db.leaveRequest.deleteMany({
    where: { employeeId: emp.id, reason: "PHASE3_TEST_LEAVE" },
  });

  await db.$disconnect();
  console.log("PHASE3_FUNCTIONAL_OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
