/**
 * Ensures admin@hcm.com has an ACTIVE employee profile (for own attendance).
 * Run: npx ts-node --project tsconfig.seed.json scripts/ensure-admin-employee.ts
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import { resolve } from "path";

function loadEnv() {
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = value;
    }
  } catch {
    /* ignore */
  }
}

async function main() {
  loadEnv();
  const prisma = new PrismaClient();
  try {
    const admin = await prisma.user.findUnique({
      where: { email: "admin@hcm.com" },
      select: { id: true, companyId: true, name: true },
    });
    if (!admin?.companyId) {
      throw new Error("admin@hcm.com not found or has no company");
    }

    const hrDept = await prisma.department.findFirst({
      where: { companyId: admin.companyId, code: "HR" },
    });
    const hrPos = await prisma.position.findFirst({
      where: { companyId: admin.companyId, code: "HRM-MGR" },
    });
    if (!hrDept || !hrPos) {
      throw new Error("HR department/position missing — run db:seed first");
    }

    const emp = await prisma.employee.upsert({
      where: { userId: admin.id },
      update: { status: "ACTIVE", firstName: "System", lastName: "Admin" },
      create: {
        empCode: "ADM-001",
        userId: admin.id,
        departmentId: hrDept.id,
        positionId: hrPos.id,
        firstName: "System",
        lastName: "Admin",
        email: "admin@hcm.com",
        phone: "+92-300-0000001",
        joiningDate: new Date("2020-01-01"),
        employmentType: "FULL_TIME",
        status: "ACTIVE",
        basicSalary: 250000,
        city: "Karachi",
        country: "Pakistan",
      },
    });

    console.log(`OK: admin employee ${emp.empCode} (${emp.id})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
