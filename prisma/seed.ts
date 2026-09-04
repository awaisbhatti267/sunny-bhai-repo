import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function assertSeedAllowed() {
  const isProd =
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production";
  if (isProd && process.env.ALLOW_PROD_SEED !== "1") {
    throw new Error(
      "Refusing to seed in production. Set ALLOW_PROD_SEED=1 only if you intentionally want demo data on the production database."
    );
  }
}

async function main() {
  assertSeedAllowed();
  console.log("Seeding database...");

  const company = await prisma.company.upsert({
    where: { slug: "emphcm-demo" },
    update: {},
    create: {
      name: "EmpHCM Demo",
      slug: "emphcm-demo",
      email: "info@emphcm.com",
      industry: "Technology",
      size: "50-200",
      country: "Pakistan",
      city: "Karachi",
      currency: "PKR",
      workingHours: 8,
      timezone: "Asia/Karachi",
      plan: "TRIAL",
    },
  });

  const existingSchedule = await prisma.workSchedule.findFirst({
    where: { companyId: company.id, isDefault: true },
  });
  if (!existingSchedule) {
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
  }
  await prisma.overtimeSettings.upsert({
    where: { companyId: company.id },
    update: {},
    create: {
      companyId: company.id,
      method: "FIXED_HOURLY",
      fixedHourlyRate: 300,
    },
  });
  await prisma.taxSettings.upsert({
    where: { companyId: company.id },
    update: {},
    create: {
      companyId: company.id,
      taxYear: new Date().getFullYear(),
      bracketsJson:
        '[{"limit":600000,"rate":0},{"limit":1200000,"rate":0.05},{"limit":2200000,"rate":0.15},{"limit":3200000,"rate":0.25},{"limit":4100000,"rate":0.3},{"limit":null,"rate":0.35}]',
    },
  });

  // Backfill companyId on legacy records
  await Promise.all([
    prisma.department.updateMany({ where: { companyId: null }, data: { companyId: company.id } }),
    prisma.position.updateMany({ where: { companyId: null }, data: { companyId: company.id } }),
    prisma.leaveType.updateMany({ where: { companyId: null }, data: { companyId: company.id } }),
    prisma.alert.updateMany({ where: { companyId: null }, data: { companyId: company.id } }),
    prisma.trainingCourse.updateMany({ where: { companyId: null }, data: { companyId: company.id } }),
    prisma.user.updateMany({ where: { companyId: null }, data: { companyId: company.id } }),
  ]);

  // Create departments
  const depts = await Promise.all([
    prisma.department.upsert({ where: { companyId_code: { companyId: company.id, code: "ENG" } }, update: {}, create: { companyId: company.id, name: "Engineering", code: "ENG", description: "Software development team" } }),
    prisma.department.upsert({ where: { companyId_code: { companyId: company.id, code: "HR" } }, update: {}, create: { companyId: company.id, name: "Human Resources", code: "HR", description: "HR and people operations" } }),
    prisma.department.upsert({ where: { companyId_code: { companyId: company.id, code: "FIN" } }, update: {}, create: { companyId: company.id, name: "Finance", code: "FIN", description: "Finance and accounting" } }),
    prisma.department.upsert({ where: { companyId_code: { companyId: company.id, code: "MKT" } }, update: {}, create: { companyId: company.id, name: "Marketing", code: "MKT", description: "Marketing and growth" } }),
    prisma.department.upsert({ where: { companyId_code: { companyId: company.id, code: "OPS" } }, update: {}, create: { companyId: company.id, name: "Operations", code: "OPS", description: "Business operations" } }),
  ]);

  const positions = await Promise.all([
    prisma.position.upsert({ where: { companyId_code: { companyId: company.id, code: "SWE-SR" } }, update: {}, create: { companyId: company.id, title: "Senior Software Engineer", code: "SWE-SR", departmentId: depts[0].id, level: "SENIOR", minSalary: 150000, maxSalary: 250000 } }),
    prisma.position.upsert({ where: { companyId_code: { companyId: company.id, code: "HRM-MGR" } }, update: {}, create: { companyId: company.id, title: "HR Manager", code: "HRM-MGR", departmentId: depts[1].id, level: "MANAGER", minSalary: 120000, maxSalary: 180000 } }),
    prisma.position.upsert({ where: { companyId_code: { companyId: company.id, code: "FIN-ANL" } }, update: {}, create: { companyId: company.id, title: "Finance Analyst", code: "FIN-ANL", departmentId: depts[2].id, level: "MID", minSalary: 100000, maxSalary: 150000 } }),
    prisma.position.upsert({ where: { companyId_code: { companyId: company.id, code: "MKT-LEAD" } }, update: {}, create: { companyId: company.id, title: "Marketing Lead", code: "MKT-LEAD", departmentId: depts[3].id, level: "LEAD", minSalary: 120000, maxSalary: 180000 } }),
    prisma.position.upsert({ where: { companyId_code: { companyId: company.id, code: "SWE-JR" } }, update: {}, create: { companyId: company.id, title: "Junior Software Engineer", code: "SWE-JR", departmentId: depts[0].id, level: "JUNIOR", minSalary: 60000, maxSalary: 100000 } }),
  ]);

  const BCRYPT_ROUNDS = 12;

  // Create Super Admin user
  const adminPassword = await bcrypt.hash("Admin@123", BCRYPT_ROUNDS);
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@hcm.com" },
    update: { companyId: company.id },
    create: { email: "admin@hcm.com", name: "System Admin", password: adminPassword, role: "SUPER_ADMIN", isActive: true, companyId: company.id },
  });

  // Super Admin also needs an employee profile so they can mark their own attendance
  await prisma.employee.upsert({
    where: { userId: adminUser.id },
    update: { status: "ACTIVE", firstName: "System", lastName: "Admin" },
    create: {
      empCode: "ADM-001",
      userId: adminUser.id,
      departmentId: depts[1].id,
      positionId: positions[1].id,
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

  // Create HR Manager user
  const hrPassword = await bcrypt.hash("Hr@123456", BCRYPT_ROUNDS);
  const hrUser = await prisma.user.upsert({
    where: { email: "hr@hcm.com" },
    update: { companyId: company.id },
    create: { email: "hr@hcm.com", name: "Sarah Khan", password: hrPassword, role: "HR_MANAGER", isActive: true, companyId: company.id },
  });

  // Create HR Manager employee
  await prisma.employee.upsert({
    where: { userId: hrUser.id },
    update: {},
    create: {
      empCode: "EMP-001",
      userId: hrUser.id,
      departmentId: depts[1].id,
      positionId: positions[1].id,
      firstName: "Sarah",
      lastName: "Khan",
      email: "hr@hcm.com",
      phone: "+92-300-1234567",
      joiningDate: new Date("2022-01-15"),
      employmentType: "FULL_TIME",
      status: "ACTIVE",
      basicSalary: 150000,
      city: "Karachi",
      country: "Pakistan",
    },
  });

  // Create sample employees
  const empPassword = await bcrypt.hash("Emp@123456", BCRYPT_ROUNDS);
  const empUsers = await Promise.all([
    prisma.user.upsert({ where: { email: "ahmed@hcm.com" }, update: {}, create: { email: "ahmed@hcm.com", name: "Ahmed Ali", password: empPassword, role: "EMPLOYEE", companyId: company.id } }),
    prisma.user.upsert({ where: { email: "fatima@hcm.com" }, update: {}, create: { email: "fatima@hcm.com", name: "Fatima Malik", password: empPassword, role: "EMPLOYEE", companyId: company.id } }),
    prisma.user.upsert({ where: { email: "usman@hcm.com" }, update: {}, create: { email: "usman@hcm.com", name: "Usman Raza", password: empPassword, role: "EMPLOYEE", companyId: company.id } }),
    prisma.user.upsert({ where: { email: "ayesha@hcm.com" }, update: {}, create: { email: "ayesha@hcm.com", name: "Ayesha Siddiqui", password: empPassword, role: "EMPLOYEE", companyId: company.id } }),
  ]);

  // Employee-equivalent General Manager test user
  const generalManagerUser = await prisma.user.upsert({
    where: { email: "general.manager@hcm.com" },
    update: { role: "GENERAL_MANAGER", companyId: company.id, isActive: true },
    create: {
      email: "general.manager@hcm.com",
      name: "General Manager",
      password: empPassword,
      role: "GENERAL_MANAGER",
      companyId: company.id,
      isActive: true,
    },
  });
  await prisma.employee.upsert({
    where: { userId: generalManagerUser.id },
    update: { status: "ACTIVE" },
    create: {
      empCode: "EMP-GM-001",
      userId: generalManagerUser.id,
      departmentId: depts[4].id,
      positionId: positions[0].id,
      firstName: "General",
      lastName: "Manager",
      email: "general.manager@hcm.com",
      joiningDate: new Date("2024-01-01"),
      employmentType: "FULL_TIME",
      status: "ACTIVE",
      basicSalary: 200000,
      city: "Karachi",
      country: "Pakistan",
    },
  });

  // Extra RBAC demo roles
  const rolePassword = await bcrypt.hash("Role@123456", BCRYPT_ROUNDS);
  const deptHeadUser = await prisma.user.upsert({
    where: { email: "depthead@hcm.com" },
    update: { role: "DEPT_HEAD", companyId: company.id, isActive: true },
    create: {
      email: "depthead@hcm.com",
      name: "Imran Dept Head",
      password: rolePassword,
      role: "DEPT_HEAD",
      companyId: company.id,
      isActive: true,
    },
  });
  const financeUser = await prisma.user.upsert({
    where: { email: "finance@hcm.com" },
    update: { role: "FINANCE", companyId: company.id, isActive: true },
    create: {
      email: "finance@hcm.com",
      name: "Nadia Finance",
      password: rolePassword,
      role: "FINANCE",
      companyId: company.id,
      isActive: true,
    },
  });
  const recruiterUser = await prisma.user.upsert({
    where: { email: "recruiter@hcm.com" },
    update: { role: "RECRUITER", companyId: company.id, isActive: true },
    create: {
      email: "recruiter@hcm.com",
      name: "Omar Recruiter",
      password: rolePassword,
      role: "RECRUITER",
      companyId: company.id,
      isActive: true,
    },
  });

  await prisma.employee.upsert({
    where: { userId: deptHeadUser.id },
    update: {},
    create: {
      empCode: "EMP-006",
      userId: deptHeadUser.id,
      departmentId: depts[0].id,
      positionId: positions[0].id,
      firstName: "Imran",
      lastName: "DeptHead",
      email: "depthead@hcm.com",
      joiningDate: new Date("2021-05-01"),
      employmentType: "FULL_TIME",
      status: "ACTIVE",
      basicSalary: 200000,
      city: "Karachi",
      country: "Pakistan",
    },
  });
  await prisma.employee.upsert({
    where: { userId: financeUser.id },
    update: {},
    create: {
      empCode: "EMP-007",
      userId: financeUser.id,
      departmentId: depts[2].id,
      positionId: positions[2].id,
      firstName: "Nadia",
      lastName: "Finance",
      email: "finance@hcm.com",
      joiningDate: new Date("2021-08-01"),
      employmentType: "FULL_TIME",
      status: "ACTIVE",
      basicSalary: 140000,
      city: "Karachi",
      country: "Pakistan",
    },
  });
  await prisma.employee.upsert({
    where: { userId: recruiterUser.id },
    update: {},
    create: {
      empCode: "EMP-008",
      userId: recruiterUser.id,
      departmentId: depts[1].id,
      positionId: positions[1].id,
      firstName: "Omar",
      lastName: "Recruiter",
      email: "recruiter@hcm.com",
      joiningDate: new Date("2022-11-01"),
      employmentType: "FULL_TIME",
      status: "ACTIVE",
      basicSalary: 120000,
      city: "Karachi",
      country: "Pakistan",
    },
  });

  const empData = [
    { code: "EMP-002", userId: empUsers[0].id, deptIdx: 0, posIdx: 0, firstName: "Ahmed", lastName: "Ali", email: "ahmed@hcm.com", salary: 180000, joining: "2022-03-01" },
    { code: "EMP-003", userId: empUsers[1].id, deptIdx: 3, posIdx: 3, firstName: "Fatima", lastName: "Malik", email: "fatima@hcm.com", salary: 130000, joining: "2022-06-15" },
    { code: "EMP-004", userId: empUsers[2].id, deptIdx: 0, posIdx: 4, firstName: "Usman", lastName: "Raza", email: "usman@hcm.com", salary: 80000, joining: "2023-01-10" },
    { code: "EMP-005", userId: empUsers[3].id, deptIdx: 2, posIdx: 2, firstName: "Ayesha", lastName: "Siddiqui", email: "ayesha@hcm.com", salary: 110000, joining: "2021-09-01" },
  ];

  for (const e of empData) {
    await prisma.employee.upsert({
      where: { userId: e.userId },
      update: {},
      create: {
        empCode: e.code,
        userId: e.userId,
        departmentId: depts[e.deptIdx].id,
        positionId: positions[e.posIdx].id,
        firstName: e.firstName,
        lastName: e.lastName,
        email: e.email,
        joiningDate: new Date(e.joining),
        employmentType: "FULL_TIME",
        status: "ACTIVE",
        basicSalary: e.salary,
        city: "Karachi",
        country: "Pakistan",
      },
    });
  }

  // Leave types
  await Promise.all([
    prisma.leaveType.upsert({ where: { companyId_code: { companyId: company.id, code: "AL" } }, update: {}, create: { companyId: company.id, name: "Annual Leave", code: "AL", allowedDays: 21, isPaid: true } }),
    prisma.leaveType.upsert({ where: { companyId_code: { companyId: company.id, code: "SL" } }, update: {}, create: { companyId: company.id, name: "Sick Leave", code: "SL", allowedDays: 10, isPaid: true } }),
    prisma.leaveType.upsert({ where: { companyId_code: { companyId: company.id, code: "CL" } }, update: {}, create: { companyId: company.id, name: "Casual Leave", code: "CL", allowedDays: 7, isPaid: true } }),
    prisma.leaveType.upsert({ where: { companyId_code: { companyId: company.id, code: "UL" } }, update: {}, create: { companyId: company.id, name: "Unpaid Leave", code: "UL", allowedDays: 30, isPaid: false } }),
    prisma.leaveType.upsert({ where: { companyId_code: { companyId: company.id, code: "ML" } }, update: {}, create: { companyId: company.id, name: "Maternity Leave", code: "ML", allowedDays: 90, isPaid: true } }),
  ]);

  // Sample job postings
  await prisma.jobPosting.createMany({
    data: [
      {
        title: "Full Stack Developer",
        departmentId: depts[0].id,
        positions: 2,
        type: "FULL_TIME",
        location: "Karachi",
        description: "We need a skilled Full Stack Developer to join our growing team.",
        requirements: "3+ years experience with React, Node.js, PostgreSQL",
        salaryMin: 100000,
        salaryMax: 200000,
        deadline: new Date("2025-12-31"),
        status: "OPEN",
      },
      {
        title: "Digital Marketing Specialist",
        departmentId: depts[3].id,
        positions: 1,
        type: "FULL_TIME",
        location: "Lahore",
        description: "Drive our digital marketing strategy and campaigns.",
        requirements: "2+ years in digital marketing, Google Ads certified",
        salaryMin: 80000,
        salaryMax: 120000,
        deadline: new Date("2025-11-30"),
        status: "OPEN",
      },
    ],
  });

  console.log("Database seeded successfully!");
  console.log("\nLogin credentials:");
  console.log("Super Admin: admin@hcm.com / Admin@123");
  console.log("HR Manager:  hr@hcm.com / Hr@123456");
  console.log("Employee:    ahmed@hcm.com / Emp@123456");
  console.log("Dept Head:   depthead@hcm.com / Role@123456");
  console.log("Finance:     finance@hcm.com / Role@123456");
  console.log("Recruiter:   recruiter@hcm.com / Role@123456");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
