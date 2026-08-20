/**
 * Wipe all app data and bootstrap a fresh organization with one SUPER_ADMIN.
 *
 *   npx ts-node --project tsconfig.seed.json scripts/bootstrap-fresh-org.ts
 *
 * Requires CONFIRM_WIPE=1 so this cannot run by accident.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/** Login credentials for the new owner (plain text — DB stores bcrypt hash only). */
export const OWNER = {
  email: "sunnywazeer109@gmail.com",
  name: "Sunny Wazeer",
  password: "Sunny@EmpHCM#2026",
  companyName: "EmpHCM",
  companyEmail: "sunnywazeer109@gmail.com",
} as const;

async function wipeAllTables() {
  // Truncate every public table except Prisma migrations (CASCADE clears FKs).
  await prisma.$executeRawUnsafe(`
    DO $$
    DECLARE
      r RECORD;
    BEGIN
      FOR r IN (
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename <> '_prisma_migrations'
      ) LOOP
        EXECUTE 'TRUNCATE TABLE ' || quote_ident(r.tablename) || ' RESTART IDENTITY CASCADE';
      END LOOP;
    END $$;
  `);
}

async function main() {
  if (process.env.CONFIRM_WIPE !== "1") {
    throw new Error(
      'Refusing to wipe. Re-run with CONFIRM_WIPE=1 (this deletes ALL employees, users, and company data).'
    );
  }

  console.log("Wiping all existing data…");
  await wipeAllTables();
  console.log("Database empty.");

  const hashed = await bcrypt.hash(OWNER.password, 12);

  const company = await prisma.company.create({
    data: {
      name: OWNER.companyName,
      slug: "emphcm",
      email: OWNER.companyEmail,
      industry: "Technology",
      size: "1-50",
      country: "Pakistan",
      city: "Karachi",
      currency: "PKR",
      workingHours: 8,
      timezone: "Asia/Karachi",
      plan: "PROFESSIONAL",
      isActive: true,
    },
  });

  await prisma.workSchedule.create({
    data: {
      companyId: company.id,
      name: "Default",
      startTime: "09:30",
      endTime: "17:00",
      breakMinutes: 50,
      workingDays: "[1,2,3,4,5]",
      isDefault: true,
    },
  });

  await prisma.overtimeSettings.create({
    data: {
      companyId: company.id,
      method: "FIXED_HOURLY",
      fixedHourlyRate: 300,
    },
  });

  await prisma.taxSettings.create({
    data: {
      companyId: company.id,
      taxYear: new Date().getFullYear(),
      bracketsJson:
        '[{"limit":600000,"rate":0},{"limit":1200000,"rate":0.05},{"limit":2200000,"rate":0.15},{"limit":3200000,"rate":0.25},{"limit":4100000,"rate":0.3},{"limit":null,"rate":0.35}]',
    },
  });

  // Minimal org structure so Add Employee works immediately
  const hrDept = await prisma.department.create({
    data: {
      companyId: company.id,
      name: "Human Resources",
      code: "HR",
      description: "HR and people operations",
    },
  });
  const genDept = await prisma.department.create({
    data: {
      companyId: company.id,
      name: "General",
      code: "GEN",
      description: "General / unassigned",
    },
  });

  const adminPos = await prisma.position.create({
    data: {
      companyId: company.id,
      departmentId: hrDept.id,
      title: "System Administrator",
      code: "ADMIN",
      level: "DIRECTOR",
    },
  });
  await prisma.position.create({
    data: {
      companyId: company.id,
      departmentId: hrDept.id,
      title: "HR Manager",
      code: "HRM",
      level: "MANAGER",
    },
  });
  await prisma.position.create({
    data: {
      companyId: company.id,
      departmentId: genDept.id,
      title: "Employee",
      code: "EMP",
      level: "JUNIOR",
    },
  });

  const leaveDefaults = [
    { name: "Annual Leave", code: "AL", allowedDays: 14, isPaid: true },
    { name: "Sick Leave", code: "SL", allowedDays: 10, isPaid: true },
    { name: "Casual Leave", code: "CL", allowedDays: 8, isPaid: true },
  ];
  for (const lt of leaveDefaults) {
    await prisma.leaveType.create({
      data: {
        companyId: company.id,
        name: lt.name,
        code: lt.code,
        allowedDays: lt.allowedDays,
        isPaid: lt.isPaid,
        isActive: true,
      },
    });
  }

  const admin = await prisma.user.create({
    data: {
      email: OWNER.email,
      name: OWNER.name,
      password: hashed,
      role: "SUPER_ADMIN",
      isActive: true,
      mustChangePassword: false,
      companyId: company.id,
    },
  });

  await prisma.employee.create({
    data: {
      empCode: "ADM-001",
      userId: admin.id,
      companyId: company.id,
      departmentId: hrDept.id,
      positionId: adminPos.id,
      firstName: "Sunny",
      lastName: "Wazeer",
      email: OWNER.email,
      joiningDate: new Date(),
      employmentType: "FULL_TIME",
      status: "ACTIVE",
      basicSalary: 0,
      city: "Karachi",
      country: "Pakistan",
    },
  });

  console.log("\n========================================");
  console.log(" Fresh organization ready");
  console.log("========================================");
  console.log(` Company : ${OWNER.companyName}`);
  console.log(` Admin   : ${OWNER.name}`);
  console.log(` Email   : ${OWNER.email}`);
  console.log(` Password: ${OWNER.password}`);
  console.log(` Role    : SUPER_ADMIN`);
  console.log("========================================");
  console.log(" (Password is bcrypt-hashed in the database.)");
  console.log(" Next: login → Settings → add HR → add employees.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
