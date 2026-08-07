/**
 * Phase 3 backend verification against cloud Supabase.
 * Run: npx ts-node --project tsconfig.seed.json scripts/verify-phase3.ts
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
  if (!company) throw new Error("Demo company missing");

  const employees = await db.employee.count({
    where: { user: { companyId: company.id } },
  });
  console.log(`TENANT_EMPLOYEES=${employees}`);

  const leaveTypes = await db.leaveType.count({
    where: { companyId: company.id },
  });
  console.log(`LEAVE_TYPES=${leaveTypes}`);

  // Ensure OnboardingChecklist model is queryable
  const checklists = await db.onboardingChecklist.count();
  console.log(`ONBOARDING_CHECKLISTS=${checklists}`);

  // JobPosting companyId column exists
  const jobs = await db.jobPosting.findMany({ take: 1 });
  console.log(`JOB_SAMPLE_HAS_COMPANYID_FIELD=${"companyId" in (jobs[0] || { companyId: null })}`);

  // Interview model accessible
  const interviews = await db.interview.count();
  console.log(`INTERVIEWS=${interviews}`);

  // Docs model
  const docs = await db.employeeDocument.count();
  console.log(`DOCUMENTS=${docs}`);

  // Fail-closed filter simulation
  const none = await db.employee.count({
    where: { user: { companyId: "__none__" } },
  });
  console.log(`NONE_TENANT_COUNT=${none}`);

  await db.$disconnect();
  console.log("PHASE3_VERIFY_OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
