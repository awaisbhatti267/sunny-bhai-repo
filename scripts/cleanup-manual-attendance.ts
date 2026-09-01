/**
 * Clean up manually marked attendance records that have wrong or missing timing.
 * Remove duplicates and keep only records with valid check-in/check-out times.
 */
import { db } from "@/lib/db";

export async function cleanupManualAttendanceRecords(companyId: string) {
  console.log(`Starting cleanup for company: ${companyId}`);

  // Find all attendance records with NULL checkIn or checkOut (manually marked empty ones)
  const emptyRecords = await db.attendance.findMany({
    where: {
      companyId,
      OR: [{ checkIn: null }, { checkOut: null }],
    },
    select: {
      id: true,
      employeeId: true,
      date: true,
      checkIn: true,
      checkOut: true,
      status: true,
    },
    orderBy: { date: "desc" },
  });

  console.log(`Found ${emptyRecords.length} records with empty checkIn/checkOut`);

  let deletedCount = 0;
  let keptCount = 0;

  // For each employee-date combo, check if there's a better record
  for (const emptyRecord of emptyRecords) {
    // Check if there's another record for same employee on same date with valid times
    const betterRecord = await db.attendance.findFirst({
      where: {
        employeeId: emptyRecord.employeeId,
        date: emptyRecord.date,
        NOT: { id: emptyRecord.id },
        checkIn: { not: null },
        checkOut: { not: null },
      },
      select: { id: true },
    });

    if (betterRecord) {
      // Delete the empty/manual record since there's a better one
      await db.attendance.delete({
        where: { id: emptyRecord.id },
      });
      deletedCount++;
      console.log(`Deleted empty record: ${emptyRecord.id} (better record exists)`);
    } else {
      keptCount++;
      console.log(`Kept record: ${emptyRecord.id} (no better alternative)`);
    }
  }

  console.log(`Cleanup complete: Deleted ${deletedCount}, Kept ${keptCount}`);
  return { deletedCount, keptCount };
}

// Run the cleanup
const companyId = process.argv[2];
if (!companyId) {
  console.error("Usage: ts-node cleanup-attendance.ts <companyId>");
  process.exit(1);
}

cleanupManualAttendanceRecords(companyId)
  .then((result) => {
    console.log(`✓ Cleanup finished:`, result);
    process.exit(0);
  })
  .catch((error) => {
    console.error(`✗ Cleanup failed:`, error);
    process.exit(1);
  });
