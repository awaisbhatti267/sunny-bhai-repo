/**
 * Upsert Phase 6 Should demo roles without full reseed.
 * Run: npx ts-node --project tsconfig.seed.json scripts/seed-rbac-roles.ts
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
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

function assertSeedAllowed() {
  const isProd =
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production";
  if (isProd && process.env.ALLOW_PROD_SEED !== "1") {
    throw new Error(
      "Refusing to seed RBAC roles in production. Set ALLOW_PROD_SEED=1 to override."
    );
  }
}

async function main() {
  loadEnv();
  assertSeedAllowed();
  const db = new PrismaClient();
  const company = await db.company.findFirst({
    where: { slug: "emphcm-demo" },
  });
  if (!company) throw new Error("emphcm-demo company missing — run full seed first");

  const depts = await db.department.findMany({
    where: { companyId: company.id },
    orderBy: { code: "asc" },
  });
  const positions = await db.position.findMany({
    where: { companyId: company.id },
  });
  if (!depts.length || !positions.length) {
    throw new Error("departments/positions missing");
  }

  const eng =
    depts.find((d) => d.code === "ENG" || d.name.includes("Engineering")) ||
    depts[0];
  const hr =
    depts.find((d) => d.code === "HR" || d.name.includes("Human")) || depts[0];
  const fin =
    depts.find((d) => d.code === "FIN" || d.name.includes("Finance")) ||
    depts[0];

  const password = await bcrypt.hash("Role@123456", 12);

  const roles = [
    {
      email: "general.manager@hcm.com",
      name: "General Manager",
      role: "GENERAL_MANAGER",
      empCode: "EMP-GM-001",
      firstName: "General",
      lastName: "Manager",
      departmentId: depts[0].id,
      positionId: positions[0].id,
      salary: 200000,
    },
    {
      email: "depthead@hcm.com",
      name: "Imran Dept Head",
      role: "DEPT_HEAD",
      empCode: "EMP-006",
      firstName: "Imran",
      lastName: "DeptHead",
      departmentId: eng.id,
      positionId: positions[0].id,
      salary: 200000,
    },
    {
      email: "finance@hcm.com",
      name: "Nadia Finance",
      role: "FINANCE",
      empCode: "EMP-007",
      firstName: "Nadia",
      lastName: "Finance",
      departmentId: fin.id,
      positionId: positions.find((p) => p.code.includes("FIN"))?.id || positions[0].id,
      salary: 140000,
    },
    {
      email: "recruiter@hcm.com",
      name: "Omar Recruiter",
      role: "RECRUITER",
      empCode: "EMP-008",
      firstName: "Omar",
      lastName: "Recruiter",
      departmentId: hr.id,
      positionId: positions.find((p) => p.code.includes("HR"))?.id || positions[0].id,
      salary: 120000,
    },
  ];

  for (const r of roles) {
    const user = await db.user.upsert({
      where: { email: r.email },
      update: {
        role: r.role,
        companyId: company.id,
        isActive: true,
        password,
        name: r.name,
      },
      create: {
        email: r.email,
        name: r.name,
        password,
        role: r.role,
        companyId: company.id,
        isActive: true,
      },
    });

    await db.employee.upsert({
      where: { userId: user.id },
      update: { status: "ACTIVE" },
      create: {
        empCode: r.empCode,
        userId: user.id,
        departmentId: r.departmentId,
        positionId: r.positionId,
        firstName: r.firstName,
        lastName: r.lastName,
        email: r.email,
        joiningDate: new Date("2022-01-01"),
        employmentType: "FULL_TIME",
        status: "ACTIVE",
        basicSalary: r.salary,
        city: "Karachi",
        country: "Pakistan",
      },
    });
    console.log(`OK ${r.role} ${r.email}`);
  }

  await db.$disconnect();
  console.log("\nPassword for all three: Role@123456");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
