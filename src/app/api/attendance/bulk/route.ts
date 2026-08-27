import { db } from "@/lib/db";
import {
  APPROVER_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { employeeTenantWhere, getCompanyForTenant } from "@/lib/tenant";
import { calcOvertime } from "@/lib/hr-rules";
import {
  getCompanyLatePolicy,
  isLateCheckIn,
  syncTodayAttendanceLateStatuses,
} from "@/lib/attendance-late";
import { parseBody, serverError } from "@/lib/validate";
import { attendanceBulkSchema } from "@/lib/validators";

function combineDateTime(dateInput: string | Date, time?: string | null): Date | null {
  if (!time) return null;
  if (time.includes("T") || time.length > 10) return new Date(time);
  const d = new Date(dateInput);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const t = time.length === 5 ? `${time}:00` : time;
  return new Date(`${y}-${m}-${day}T${t}`);
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, attendanceBulkSchema);
    if (!parsed.ok) return parsed.error;
    const { employeeIds, date, checkIn, checkOut, status, notes } = parsed.data;

    const day = new Date(date);
    day.setHours(0, 0, 0, 0);
    const dayEnd = new Date(day);
    dayEnd.setHours(23, 59, 59, 999);

    const inTenant = await db.employee.findMany({
      where: {
        id: { in: employeeIds },
        ...employeeTenantWhere(tenant.companyId),
      },
      select: { id: true },
    });
    const allowedIds = inTenant.map((e) => e.id);
    if (allowedIds.length === 0) {
      return apiError("No valid employees in your company", 403, "FORBIDDEN");
    }

    const onLeave = await db.leaveRequest.findMany({
      where: {
        employeeId: { in: allowedIds },
        status: "APPROVED",
        fromDate: { lte: dayEnd },
        toDate: { gte: day },
      },
      select: { employeeId: true },
    });
    const leaveSet = new Set(onLeave.map((l) => l.employeeId));
    const markIds = allowedIds.filter((id) => !leaveSet.has(id));

    const company = await getCompanyForTenant(tenant.companyId);
    const workingHours = company?.workingHours ?? 8;
    const latePolicy = await getCompanyLatePolicy(tenant.companyId);
    const checkInDate = combineDateTime(day, checkIn);
    const checkOutDate = combineDateTime(day, checkOut);

    let workHours: number | null = null;
    let overtime: number | null = null;
    let finalStatus = status || "PRESENT";
    if (checkInDate && checkOutDate) {
      workHours =
        (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60);
      overtime = calcOvertime(workHours, workingHours);
    }
    if (
      checkInDate &&
      isLateCheckIn(checkInDate, latePolicy) &&
      finalStatus === "PRESENT"
    ) {
      finalStatus = "LATE";
    }

    if (markIds.length > 0) {
      await db.$transaction([
        db.attendance.deleteMany({
          where: { employeeId: { in: markIds }, date: day },
        }),
        db.attendance.createMany({
          data: markIds.map((employeeId) => ({
            employeeId,
            companyId: tenant.companyId,
            date: day,
            checkIn: checkInDate,
            checkOut: checkOutDate,
            workHours,
            overtime,
            status: finalStatus,
            notes: notes || null,
          })),
        }),
      ]);
    }

    const { revalidateModule } = await import("@/lib/revalidate");
    await syncTodayAttendanceLateStatuses(tenant.companyId);
    revalidateModule("attendance");
    return Response.json({
      success: true,
      marked: markIds.length,
      skippedLeave: leaveSet.size,
      skippedNotInTenant: employeeIds.length - allowedIds.length,
    });
  } catch (err) {
    return serverError("attendance/bulk", err, "Failed to mark bulk attendance");
  }
}
