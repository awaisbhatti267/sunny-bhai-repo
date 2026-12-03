import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // Find the demo company
  const company = await prisma.company.findFirst({
    where: { slug: "emphcm-demo" },
    select: { id: true },
  });
  if (!company) throw new Error("Company not found. Run db:seed first.");

  const dept = await prisma.department.findFirst({
    where: { companyId: company.id, code: "ENG" },
    select: { id: true },
  });
  const position = await prisma.position.findFirst({
    where: { companyId: company.id, code: "SWE-JR" },
    select: { id: true },
  });

  const password = await bcrypt.hash("Test@12345", 12);

  const user = await prisma.user.upsert({
    where: { email: "testemployee@hcm.com" },
    update: { companyId: company.id },
    create: {
      email: "testemployee@hcm.com",
      name: "Zumar Mushtaq",
      password,
      role: "EMPLOYEE",
      isActive: true,
      companyId: company.id,
    },
  });

  await prisma.employee.upsert({
    where: { userId: user.id },
    update: { status: "ACTIVE" },
    create: {
      empCode: "EMP-TEST-01",
      userId: user.id,
      departmentId: dept!.id,
      positionId: position!.id,
      firstName: "Zumar",
      lastName: "Mushtaq",
      email: "testemployee@hcm.com",
      phone: "+92-300-1234567",
      joiningDate: new Date("2025-01-01"),
      employmentType: "FULL_TIME",
      status: "ACTIVE",
      basicSalary: 80000,
      city: "Karachi",
      country: "Pakistan",
    },
  });

  console.log("✅ Employee created!");
  console.log("Email:    testemployee@hcm.com");
  console.log("Password: Test@12345");
  console.log("Name:     Zumar Mushtaq");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
