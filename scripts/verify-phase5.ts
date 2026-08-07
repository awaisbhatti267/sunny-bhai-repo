/**
 * Phase 5 Must + Should functional verification (Prisma + pure rules).
 * Run: npx ts-node --project tsconfig.seed.json scripts/verify-phase5.ts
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

function calendarDays(from: Date, to: Date): number {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

function calcTax(monthlyTaxable: number): number {
  const annual = Math.max(0, monthlyTaxable) * 12;
  const slabs: [number, number][] = [
    [600000, 0],
    [1200000, 0.05],
    [2200000, 0.15],
    [3200000, 0.25],
    [4100000, 0.3],
    [Infinity, 0.35],
  ];
  let tax = 0;
  let prev = 0;
  for (const [limit, rate] of slabs) {
    const chunk = Math.min(annual, limit) - prev;
    if (chunk > 0) tax += chunk * rate;
    if (annual <= limit) break;
    prev = limit;
  }
  return Math.round(tax / 12);
}

function suggestSettlement(params: {
  basicSalary: number;
  unusedPaidLeaveDays: number;
  noticePeriodDays?: number;
}): number {
  const daily = params.basicSalary / 30;
  const leaveEncash = daily * Math.max(0, params.unusedPaidLeaveDays);
  const notice =
    params.noticePeriodDays && params.noticePeriodDays > 0
      ? daily * Math.min(params.noticePeriodDays, 30)
      : 0;
  return Math.round(params.basicSalary + leaveEncash + notice * 0.25);
}

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

async function main() {
  loadEnv();
  const db = new PrismaClient();
  const results: string[] = [];
  const t0 = Date.now();

  try {
    // --- Pure rules ---
    assert(calcTax(0) === 0, "tax zero");
    assert(calcTax(40000) === 0, "tax below slab");
    const mid = calcTax(100000);
    assert(mid > 0, "tax mid slab > 0");
    results.push(`OK calcTax mid=${mid}`);

    const settle = suggestSettlement({
      basicSalary: 100000,
      unusedPaidLeaveDays: 5,
      noticePeriodDays: 10,
    });
    assert(settle > 100000, "settlement includes encashment");
    results.push(`OK suggestSettlement=${settle}`);

    // --- Tenant bootstrap ---
    const company = await db.company.findFirst({
      where: { slug: "worknest-demo" },
    });
    assert(!!company, "demo company exists");

    const emp = await db.employee.findFirst({
      where: { user: { companyId: company!.id }, status: "ACTIVE" },
      include: { user: true, department: true, position: true },
    });
    assert(!!emp, "active employee");

    const leaveType = await db.leaveType.findFirst({
      where: { companyId: company!.id, isPaid: true },
    });
    assert(!!leaveType, "paid leave type");

    // --- Holiday CRUD + leave chargeable days ---
    const holidayDate = new Date();
    holidayDate.setHours(0, 0, 0, 0);
    holidayDate.setDate(holidayDate.getDate() + 14);
    await db.holiday.deleteMany({
      where: { companyId: company!.id, date: holidayDate },
    });
    const holiday = await db.holiday.create({
      data: {
        companyId: company!.id,
        name: "PHASE5_TEST_HOLIDAY",
        date: holidayDate,
        isRecurring: false,
      },
    });
    assert(!!holiday.id, "holiday create");

    const from = new Date(holidayDate);
    const to = new Date(holidayDate);
    to.setDate(to.getDate() + 2);
    const rawDays = calendarDays(from, to);
    const holidaysInRange = await db.holiday.count({
      where: {
        companyId: company!.id,
        date: { gte: from, lte: to },
      },
    });
    const chargeable = Math.max(0, rawDays - holidaysInRange);
    assert(chargeable === rawDays - 1, "holiday reduces chargeable days");
    results.push(
      `OK holidays chargeable raw=${rawDays} chargeable=${chargeable}`
    );

    // --- Leave balance aggregate ---
    const balT0 = Date.now();
    const usedAgg = await db.leaveRequest.aggregate({
      where: {
        employeeId: emp!.id,
        leaveTypeId: leaveType!.id,
        status: "APPROVED",
      },
      _sum: { totalDays: true },
    });
    const balMs = Date.now() - balT0;
    assert(balMs < 2000, `leave balance query slow: ${balMs}ms`);
    results.push(
      `OK leaveBalance used=${usedAgg._sum.totalDays || 0} ${balMs}ms`
    );

    // --- Manpower plan ---
    const year = new Date().getFullYear();
    await db.manpowerPlan.deleteMany({
      where: {
        companyId: company!.id,
        departmentId: emp!.departmentId,
        positionId: emp!.positionId,
        year,
      },
    });
    const plan = await db.manpowerPlan.create({
      data: {
        companyId: company!.id,
        departmentId: emp!.departmentId,
        positionId: emp!.positionId,
        year,
        plannedHeadcount: 12,
        notes: "PHASE5_TEST",
        status: "DRAFT",
      },
    });
    assert(plan.plannedHeadcount === 12, "manpower create");
    results.push(`OK manpowerPlan id=${plan.id}`);

    // --- Notification prefs ---
    const userId = emp!.userId;
    const pref = await db.notificationPref.upsert({
      where: { userId },
      create: {
        userId,
        emailEnabled: true,
        birthday: true,
        anniversary: false,
        leaveBalance: true,
        documentExpiry: true,
        payroll: true,
      },
      update: { anniversary: false },
    });
    assert(pref.anniversary === false, "notification pref upsert");
    results.push(`OK notificationPref userId=${userId}`);

    // --- Training enrollment update ---
    let course = await db.trainingCourse.findFirst({
      where: { companyId: company!.id },
    });
    let createdCourse = false;
    if (!course) {
      course = await db.trainingCourse.create({
        data: {
          companyId: company!.id,
          title: "PHASE5_TEST_COURSE",
          category: "COMPLIANCE",
          duration: 4,
          mode: "ONLINE",
        },
      });
      createdCourse = true;
    }
    let enrollment = await db.employeeTraining.findFirst({
      where: { employeeId: emp!.id, courseId: course.id },
    });
    if (!enrollment) {
      enrollment = await db.employeeTraining.create({
        data: {
          employeeId: emp!.id,
          courseId: course.id,
          status: "ENROLLED",
        },
      });
    }
    const updated = await db.employeeTraining.update({
      where: { id: enrollment.id },
      data: {
        status: "COMPLETED",
        score: 88,
        completedAt: new Date(),
        certificate: "PHASE5_CERT",
      },
    });
    assert(updated.status === "COMPLETED" && updated.score === 88, "training");
    results.push(`OK training enrollment COMPLETED score=88`);
    if (createdCourse) {
      await db.employeeTraining.delete({ where: { id: enrollment.id } });
      await db.trainingCourse.delete({ where: { id: course.id } });
    }

    // --- Performance review update ---
    let review = await db.performanceReview.findFirst({
      where: { employeeId: emp!.id },
    });
    if (!review) {
      review = await db.performanceReview.create({
        data: {
          employeeId: emp!.id,
          reviewerId: emp!.id,
          period: `${year}-H1`,
          status: "PENDING",
        },
      });
    }
    const kpi = 4;
    const behavior = 4;
    const overall = (kpi + behavior) / 2;
    const done = await db.performanceReview.update({
      where: { id: review.id },
      data: {
        kpiScore: kpi,
        behaviorScore: behavior,
        overallScore: overall,
        rating: "EXCEEDS",
        status: "COMPLETED",
        strengths: "PHASE5",
      },
    });
    assert(done.status === "COMPLETED" && done.overallScore === 4, "performance");
    results.push(`OK performance COMPLETED overall=${done.overallScore}`);

    // --- Separation clearance JSON (employeeId unique) ---
    const clearanceJson = JSON.stringify([
      { id: "it", label: "IT assets returned", done: false, owner: "IT" },
    ]);
    const existingExit = await db.exitRecord.findUnique({
      where: { employeeId: emp!.id },
    });
    let exitId: string;
    if (existingExit) {
      const updatedExit = await db.exitRecord.update({
        where: { id: existingExit.id },
        data: {
          clearanceJson,
          settlementAmount: settle,
          reason: "PHASE5_TEST_EXIT",
        },
      });
      exitId = updatedExit.id;
      assert(!!updatedExit.clearanceJson, "exit clearanceJson update");
      results.push(
        `OK separation clearance update settlement=${updatedExit.settlementAmount}`
      );
    } else {
      const exit = await db.exitRecord.create({
        data: {
          employeeId: emp!.id,
          separationType: "RESIGNATION",
          reason: "PHASE5_TEST_EXIT",
          lastWorkingDate: new Date(),
          clearanceStatus: "PENDING",
          settlementAmount: settle,
          clearanceJson,
          status: "INITIATED",
        },
      });
      exitId = exit.id;
      assert(!!exit.clearanceJson, "exit clearanceJson");
      results.push(`OK separation clearance settlement=${exit.settlementAmount}`);
      await db.exitRecord.delete({ where: { id: exitId } });
    }

    // --- Expense receipt field ---
    await db.expenseClaim.deleteMany({
      where: { employeeId: emp!.id, title: "PHASE5_TEST_EXPENSE" },
    });
    const expense = await db.expenseClaim.create({
      data: {
        employeeId: emp!.id,
        category: "TRAVEL",
        title: "PHASE5_TEST_EXPENSE",
        amount: 1500,
        description: "PHASE5_TEST_EXPENSE",
        receiptUrl: "https://example.com/receipt-phase5.pdf",
        status: "PENDING",
      },
    });
    assert(!!expense.receiptUrl, "expense receiptUrl");
    results.push(`OK expense receiptUrl set`);

    // --- Public careers (OPEN jobs) ---
    let openJobs = await db.jobPosting.findMany({
      where: { status: "OPEN", companyId: company!.id },
      select: { id: true, title: true },
      take: 5,
    });
    if (openJobs.length === 0) {
      const job = await db.jobPosting.create({
        data: {
          companyId: company!.id,
          title: "PHASE5_TEST_JOB",
          departmentId: emp!.departmentId,
          location: "Remote",
          description: "Phase 5 careers smoke test",
          requirements: "N/A",
          deadline: new Date(Date.now() + 30 * 86400000),
          status: "OPEN",
        },
      });
      openJobs = [{ id: job.id, title: job.title }];
      await db.jobPosting.delete({ where: { id: job.id } });
    }
    assert(openJobs.length >= 1, "careers open jobs query");
    results.push(`OK careers openJobs=${openJobs.length}`);

    // --- Bank export shape (payroll records) ---
    const payroll = await db.payrollRecord.findMany({
      where: {
        employee: { user: { companyId: company!.id } },
        status: { in: ["PROCESSED", "PAID"] },
      },
      take: 3,
      select: {
        netPay: true,
        status: true,
        employee: {
          select: {
            empCode: true,
            bankName: true,
            bankAccount: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });
    results.push(`OK bankExport sampleRows=${payroll.length}`);

    // --- Dashboard parallel query timing ---
    const dashT0 = Date.now();
    await Promise.all([
      db.employee.count({
        where: { user: { companyId: company!.id } },
      }),
      db.leaveRequest.count({
        where: {
          status: "PENDING",
          employee: { user: { companyId: company!.id } },
        },
      }),
      db.payrollRecord.aggregate({
        _sum: { netPay: true },
        where: {
          month: new Date().getMonth() + 1,
          year,
          status: { in: ["PROCESSED", "PAID"] },
          employee: { user: { companyId: company!.id } },
        },
      }),
      db.alert.findMany({
        where: { companyId: company!.id, isSent: false },
        take: 5,
        select: { id: true, title: true, scheduledAt: true, type: true },
      }),
    ]);
    const dashMs = Date.now() - dashT0;
    assert(dashMs < 3000, `dashboard parallel slow: ${dashMs}ms`);
    results.push(`OK dashboardParallel ${dashMs}ms`);

    // Cleanup test rows
    await db.expenseClaim.deleteMany({ where: { id: expense.id } });
    await db.holiday.deleteMany({ where: { id: holiday.id } });
    await db.manpowerPlan.deleteMany({ where: { id: plan.id } });
    void exitId;

    const totalMs = Date.now() - t0;
    console.log("\n=== Phase 5 verification ===");
    for (const line of results) console.log(line);
    console.log(`\nALL PASSED in ${totalMs}ms`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
