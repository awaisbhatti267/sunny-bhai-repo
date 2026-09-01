import { db } from "@/lib/db";
import { getTenant } from "@/lib/tenant";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const tenant = await getTenant();

    if (!tenant?.companyId) {
      return NextResponse.json(
        { error: "No company found" },
        { status: 400 }
      );
    }

    // Find all attendance records with NULL checkIn or checkOut (manually marked ones)
    const emptyRecords = await db.attendance.findMany({
      where: {
        companyId: tenant.companyId,
        OR: [{ checkIn: null }, { checkOut: null }],
      },
      select: {
        id: true,
        employeeId: true,
        date: true,
        checkIn: true,
        checkOut: true,
        status: true,
        employee: { select: { firstName: true, lastName: true } },
      },
      orderBy: { date: "desc" },
    });

    console.log(`Found ${emptyRecords.length} records with empty checkIn/checkOut`);

    let deletedCount = 0;
    let keptRecords: typeof emptyRecords = [];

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
      } else {
        keptRecords.push(emptyRecord);
      }
    }

    return NextResponse.json({
      success: true,
      deletedCount,
      keptCount: keptRecords.length,
      keptRecords: keptRecords.map((r) => ({
        id: r.id,
        employee: `${r.employee.firstName} ${r.employee.lastName}`,
        date: r.date.toISOString().split("T")[0],
        status: r.status,
        reason: "No valid punch record found",
      })),
      message: `Deleted ${deletedCount} manually marked records with conflicts. Kept ${keptRecords.length} records.`,
    });
  } catch (error) {
    console.error("Cleanup error:", error);
    return NextResponse.json(
      {
        error: "Cleanup failed",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
