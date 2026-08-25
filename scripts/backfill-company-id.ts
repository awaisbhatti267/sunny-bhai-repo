/**
 * Backfill denormalized companyId on core operational tables from Employee → User.
 * Safe to re-run (only fills NULL companyId).
 *
 *   npx ts-node --project tsconfig.seed.json scripts/backfill-company-id.ts
 */
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

function loadEnv() {
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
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
      )
        v = v.slice(1, -1);
      if (!process.env[k]) process.env[k] = v;
    }
  } catch {
    /* */
  }
}

async function main() {
  loadEnv();
  const db = new PrismaClient();

  const empFromUser = await db.$executeRawUnsafe(`
    UPDATE "Employee" e
    SET "companyId" = u."companyId"
    FROM "User" u
    WHERE e."userId" = u.id
      AND e."companyId" IS NULL
      AND u."companyId" IS NOT NULL
  `);
  console.log("Employee backfill rows:", empFromUser);

  const tables = [
    "LeaveRequest",
    "Attendance",
    "ExpenseClaim",
    "Ticket",
    "TravelRequest",
    "PayrollRecord",
    "PerformanceReview",
    "HRLetter",
  ] as const;

  for (const table of tables) {
    const n = await db.$executeRawUnsafe(`
      UPDATE "${table}" t
      SET "companyId" = e."companyId"
      FROM "Employee" e
      WHERE t."employeeId" = e.id
        AND t."companyId" IS NULL
        AND e."companyId" IS NOT NULL
    `);
    console.log(`${table} backfill rows:`, n);
  }

  const tasks = await db.$executeRawUnsafe(`
    UPDATE "Task" t
    SET "companyId" = e."companyId"
    FROM "Employee" e
    WHERE t."assigneeId" = e.id
      AND t."companyId" IS NULL
      AND e."companyId" IS NOT NULL
  `);
  console.log("Task backfill rows:", tasks);

  await db.$disconnect();
  console.log("Done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
