import { after } from "next/server";
import { db } from "@/lib/db";
import {
  APPROVER_ROLES,
  apiError,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { assertEmployeeInTenant, getCompanyForTenant } from "@/lib/tenant";
import {
  calcOvertime,
  hasApprovedLeaveOnDate,
} from "@/lib/hr-rules";
import {
  getCompanyLatePolicy,
  isLateCheckIn,
  syncTodayAttendanceLateStatuses,
  todayKeyInTimezone,
} from "@/lib/attendance-late";
import {
  attendanceDayFromCheckIn,
  dateKeyInTimezone,
  repairAttendanceDatesToCheckInDay,
} from "@/lib/attendance-session";
import {
  finalizePresenceOnCheckOut,
  startPresenceOnCheckIn,
} from "@/lib/attendance-presence";
import { parseBody, serverError } from "@/lib/validate";
import { parseLocalDateKey, toLocalDateKey } from "@/lib/dates";
import { attendanceCreateSchema } from "@/lib/validators";
import { selfClockIn, selfClockOut } from "@/lib/attendance-self-punch";
import { combineDateAndTimeInTimezone } from "@/lib/timezone-display";

/** Run after HTTP response so check-in/out stays fast. */
function afterPunch(task: () => Promise<void>) {
  after(() => {
    void task().catch((err) =>
      console.error("[attendance] background punch work failed", err)
    );
  });
}

/** Close open presence segments in one write (critical path). */
async function closeOpenPresenceFast(opts: {
  companyId: string;
  employeeId: string;
  endedAt: Date;
}) {
  await db.attendancePresenceSegment.updateMany({
    where: {
      companyId: opts.companyId,
      employeeId: opts.employeeId,
      status: "OPEN",
    },
    data: {
      status: "CLOSED",
      endedAt: opts.endedAt,
      endReason: "CHECKOUT",
      lastHeartbeatAt: opts.endedAt,
    },
  });
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, attendanceCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { employeeId, date, checkIn, checkOut, status, notes } = parsed.data;

    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not found in your company", 403, "FORBIDDEN");
    }

    const selfErr = await requireSelfOrRoles(tenant, employeeId, [
      ...APPROVER_ROLES,
    ]);
    if (selfErr) return selfErr;

    let day =
      typeof date === "string"
        ? parseLocalDateKey(date)
        : parseLocalDateKey(toLocalDateKey(date));

    const company = await getCompanyForTenant(tenant.companyId);
    const workingHours = company?.workingHours ?? 8;
    const latePolicy = await getCompanyLatePolicy(tenant.companyId);

    let workHours: number | null = null;
    let overtime: number | null = null;
    let spanHours: number | null = null;
    let finalStatus = status || "PRESENT";

    const dateKey =
      typeof date === "string" ? date.slice(0, 10) : toLocalDateKey(day);
    let checkInDate = combineDateAndTimeInTimezone(
      dateKey,
      checkIn,
      latePolicy.timeZone
    );
    const checkOutDate = combineDateAndTimeInTimezone(
      dateKey,
      checkOut,
      latePolicy.timeZone
    );

    const me = await db.employee.findFirst({
      where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
      select: { id: true },
    });
    const isSelf = me?.id === employeeId;

    if (isSelf && checkOutDate) {
      const saved = await selfClockOut({
        companyId: tenant.companyId,
        employeeId,
        at: checkOutDate,
        notes,
      });
      if (!saved.ok) {
        return apiError(saved.message, saved.status, saved.code);
      }
      return Response.json({
        success: true,
        attendance: saved.data.attendance,
        closedPriorDay: saved.data.closedPriorDay,
        sessionDate: saved.data.sessionDate,
      });
    }

    if (isSelf && checkIn && !checkOutDate) {
      const todayKey = todayKeyInTimezone(latePolicy.timeZone);
      day = parseLocalDateKey(todayKey);
      const at =
        checkIn.includes("T") || checkIn.length > 10
          ? new Date(checkIn)
          : combineDateAndTimeInTimezone(
              todayKey,
              checkIn,
              latePolicy.timeZone
            );
      const saved = await selfClockIn({
        companyId: tenant.companyId,
        employeeId,
        at: at && !Number.isNaN(at.getTime()) ? at : new Date(),
        notes,
      });
      if (!saved.ok) {
        return apiError(saved.message, saved.status, saved.code);
      }
      return Response.json({
        success: true,
        attendance: saved.data.attendance,
      });
    }

    if (await hasApprovedLeaveOnDate(employeeId, day)) {
      return apiError(
        "Cannot mark attendance: employee has approved leave on this date",
        409,
        "CONFLICT"
      );
    }

    if (checkInDate && checkOutDate) {
      spanHours =
        (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60);
      workHours = spanHours;
      overtime = calcOvertime(workHours, workingHours);
    }

    if (checkInDate && isLateCheckIn(checkInDate, latePolicy) && finalStatus === "PRESENT") {
      finalStatus = "LATE";
    }

    const attendance = await db.attendance.upsert({
      where: { employeeId_date: { employeeId, date: day } },
      create: {
        employeeId,
        companyId: tenant.companyId,
        date: day,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        workHours,
        spanHours,
        overtime,
        status: finalStatus,
        notes: notes || null,
      },
      update: {
        companyId: tenant.companyId,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        status: finalStatus,
        notes: notes || null,
        // Re-check-in (no checkout): keep prior day hours until next finalize merges.
        // Checkout path sets hours below / via finalizePresence.
        ...(checkOutDate
          ? { workHours, spanHours, overtime }
          : { checkOut: null }),
      },
    });

    if (isSelf && checkInDate && !checkOutDate) {
      await startPresenceOnCheckIn({
        companyId: tenant.companyId,
        employeeId,
        attendanceId: attendance.id,
      });
    }

    if (isSelf && checkInDate && checkOutDate) {
      await closeOpenPresenceFast({
        companyId: tenant.companyId,
        employeeId,
        endedAt: checkOutDate,
      });

      const finalized = await finalizePresenceOnCheckOut({
        companyId: tenant.companyId,
        employeeId,
        attendanceId: attendance.id,
        checkIn: checkInDate!,
        checkOut: checkOutDate,
      });

      afterPunch(async () => {
        const { syncOvertimeFromAttendance } = await import(
          "@/lib/payroll-engine/sync-overtime"
        );
        await syncOvertimeFromAttendance({
          companyId: tenant.companyId,
          employeeId,
          attendanceId: attendance.id,
          checkIn: checkInDate!,
          checkOut: checkOutDate,
        });
        await syncTodayAttendanceLateStatuses(tenant.companyId);
        const { revalidateModule } = await import("@/lib/revalidate");
        revalidateModule("attendance");
      });

      return Response.json({
        success: true,
        attendance: {
          ...attendance,
          workHours: finalized.workHours,
          activeHours: finalized.activeHours,
          spanHours: finalized.spanHours,
          overtime: finalized.overtime,
        },
      });
    }

    afterPunch(async () => {
      await syncTodayAttendanceLateStatuses(tenant.companyId);
      const { revalidateModule } = await import("@/lib/revalidate");
      revalidateModule("attendance");
    });

    return Response.json({ success: true, attendance });
  } catch (err) {
    return serverError("attendance", err, "Failed to mark attendance");
  }
}
