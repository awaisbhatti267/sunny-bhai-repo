/**
 * E2E: write manual check-in 09:00 via same helper as markAttendanceAction,
 * read back and assert Karachi display is 09:00 am.
 */
import { PrismaClient } from "@prisma/client";
import { parseLocalDateKey } from "../src/lib/dates";
import {
  combineDateAndTimeInTimezone,
  formatDateTimeInTimezone,
  formatTimeInTimezone,
  resolveCompanyTimezone,
} from "../src/lib/timezone-display";

const db = new PrismaClient();

async function main() {
  const company = await db.company.findFirst({
    where: { OR: [{ slug: "emphcm-demo" }, { name: { contains: "Emp" } }] },
    select: { id: true, timezone: true, name: true },
  });
  if (!company) throw new Error("No demo company found");

  const employee = await db.employee.findFirst({
    where: { user: { companyId: company.id }, status: "ACTIVE" },
    select: { id: true, firstName: true, lastName: true, empCode: true },
  });
  if (!employee) throw new Error("No active employee");

  const tz = resolveCompanyTimezone(company.timezone);
  const dateKey = "2026-03-15"; // fixed past Sunday-ish date to avoid colliding with today punches
  const day = parseLocalDateKey(dateKey);
  const checkIn = combineDateAndTimeInTimezone(dateKey, "09:00", tz)!;
  const checkOut = combineDateAndTimeInTimezone(dateKey, "18:00", tz)!;

  console.log("Company:", company.name, "tz=", tz);
  console.log("Employee:", employee.firstName, employee.lastName, employee.empCode);
  console.log("Writing checkIn ISO:", checkIn.toISOString());

  const row = await db.attendance.upsert({
    where: { employeeId_date: { employeeId: employee.id, date: day } },
    create: {
      employeeId: employee.id,
      companyId: company.id,
      date: day,
      checkIn,
      checkOut,
      workHours: 9,
      spanHours: 9,
      status: "PRESENT",
      notes: "manual-time-e2e-test",
    },
    update: {
      companyId: company.id,
      checkIn,
      checkOut,
      workHours: 9,
      spanHours: 9,
      status: "PRESENT",
      notes: "manual-time-e2e-test",
    },
  });

  const loaded = await db.attendance.findUnique({ where: { id: row.id } });
  if (!loaded?.checkIn) throw new Error("checkIn missing after save");

  const timeShown = formatTimeInTimezone(loaded.checkIn, tz);
  const fullShown = formatDateTimeInTimezone(loaded.checkIn, tz);
  console.log("DB checkIn ISO:", loaded.checkIn.toISOString());
  console.log("Display time:", timeShown);
  console.log("Display full:", fullShown);

  const normalized = timeShown.replace(/\s/g, "").toLowerCase();
  if (!normalized.includes("9:00") && !normalized.includes("09:00")) {
    throw new Error(`FAIL: expected 9:00, got ${timeShown}`);
  }

  // cleanup test row
  await db.attendance.delete({ where: { id: row.id } });
  console.log("\nPASS: admin manual 09:00 saved & displayed as 09:00; test row cleaned");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
