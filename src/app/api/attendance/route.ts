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

function combineDateTime(
  dateInput: string | Date,
  time?: string | null
): Date | null {
  if (!time) return null;
  if (time.includes("T") || time.length > 10) {
    const d = new Date(time);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(dateInput);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const t = time.length === 5 ? `${time}:00` : time;
  const combined = new Date(`${y}-${m}-${day}T${t}`);
  return Number.isNaN(combined.getTime()) ? null : combined;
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

    let checkInDate = combineDateTime(day, checkIn);
    const checkOutDate = combineDateTime(day, checkOut);

    const me = await db.employee.findFirst({
      where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
      select: { id: true },
    });
    const isSelf = me?.id === employeeId;

    /**
     * Self clock-in: pin to company "today".
     * - Same-day open session → reject (must clock out first)
     * - Prior-day open session → auto-close so today can start fresh
     * - Same-day already checked out → upsert new check-in (timer resets)
     */
    if (isSelf && checkInDate && !checkOutDate) {
      const todayKey = todayKeyInTimezone(latePolicy.timeZone);
      day = parseLocalDateKey(todayKey);
      // Prefer client ISO instant; fall back to combine with today
      checkInDate =
        checkIn && (checkIn.includes("T") || checkIn.length > 10)
          ? new Date(checkIn)
          : combineDateTime(day, checkIn);
      if (!checkInDate || Number.isNaN(checkInDate.getTime())) {
        checkInDate = new Date();
      }

      const openSession = await db.attendance.findFirst({
        where: {
          employeeId,
          companyId: tenant.companyId,
          checkIn: { not: null },
          checkOut: null,
        },
        orderBy: { checkIn: "desc" },
      });

      if (openSession?.checkIn) {
        const openDayKey = dateKeyInTimezone(
          openSession.checkIn,
          latePolicy.timeZone
        );
        if (openDayKey === todayKey) {
          return apiError(
            "Already checked in. Clock out before checking in again.",
            409,
            "CONFLICT"
          );
        }

        // Auto-close stale overnight/open session onto its check-in day
        const closeAt = new Date();
        const staleDay = attendanceDayFromCheckIn(
          openSession.checkIn,
          latePolicy.timeZone
        );
        const staleSpan =
          (closeAt.getTime() - openSession.checkIn.getTime()) /
          (1000 * 60 * 60);
        const staleStatus =
          isLateCheckIn(openSession.checkIn, latePolicy) &&
          (openSession.status === "PRESENT" || !openSession.status)
            ? "LATE"
            : openSession.status || "PRESENT";

        const needsDateFix =
          openSession.date.getTime() !== staleDay.getTime();
        if (needsDateFix) {
          const conflict = await db.attendance.findFirst({
            where: {
              employeeId,
              date: staleDay,
              NOT: { id: openSession.id },
            },
            select: { id: true },
          });
          if (conflict) {
            await db.attendance.delete({ where: { id: conflict.id } });
          }
        }

        const closed = await db.attendance.update({
          where: { id: openSession.id },
          data: {
            companyId: tenant.companyId,
            ...(needsDateFix ? { date: staleDay } : {}),
            checkOut: closeAt,
            // Provisional wall span; overwrite with active via finalize below
            workHours: staleSpan,
            spanHours: staleSpan,
            overtime: calcOvertime(staleSpan, workingHours),
            status: staleStatus,
          },
        });

        await closeOpenPresenceFast({
          companyId: tenant.companyId,
          employeeId,
          endedAt: closeAt,
        });

        // Must await so workHours = active presence before continuing to today's check-in
        await finalizePresenceOnCheckOut({
          companyId: tenant.companyId,
          employeeId,
          attendanceId: closed.id,
          checkIn: openSession.checkIn!,
          checkOut: closeAt,
        });

        afterPunch(async () => {
          const { syncOvertimeFromAttendance } = await import(
            "@/lib/payroll-engine/sync-overtime"
          );
          await syncOvertimeFromAttendance({
            companyId: tenant.companyId,
            employeeId,
            attendanceId: closed.id,
            checkIn: openSession.checkIn!,
            checkOut: closeAt,
          });
        });
      }
    }

    /**
     * Self clock-out: always close the real open session (even if started days ago).
     * Avoids orphan open rows when client sends today's date by mistake.
     */
    if (isSelf && checkOutDate) {
      const openSession = await db.attendance.findFirst({
        where: {
          employeeId,
          companyId: tenant.companyId,
          checkIn: { not: null },
          checkOut: null,
        },
        orderBy: { checkIn: "desc" },
      });

      if (openSession?.checkIn) {
        // Always keep / fix row on the check-in calendar day (not "today")
        day = attendanceDayFromCheckIn(
          openSession.checkIn,
          latePolicy.timeZone
        );
        checkInDate = openSession.checkIn;

        if (await hasApprovedLeaveOnDate(employeeId, day)) {
          return apiError(
            "Cannot mark attendance: employee has approved leave on this date",
            409,
            "CONFLICT"
          );
        }

        spanHours =
          (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60);
        // Provisional wall values; finalizePresence overwrites workHours with active
        workHours = spanHours;
        overtime = calcOvertime(workHours, workingHours);

        if (
          checkInDate &&
          isLateCheckIn(checkInDate, latePolicy) &&
          finalStatus === "PRESENT"
        ) {
          finalStatus = "LATE";
        }

        // If date must move, avoid unique conflicts
        const needsDateFix =
          openSession.date.getTime() !== day.getTime();

        let attendance;
        if (needsDateFix) {
          const conflict = await db.attendance.findFirst({
            where: {
              employeeId,
              date: day,
              NOT: { id: openSession.id },
            },
            select: { id: true },
          });
          if (conflict) {
            await db.attendance.delete({ where: { id: conflict.id } });
          }
          attendance = await db.attendance.update({
            where: { id: openSession.id },
            data: {
              companyId: tenant.companyId,
              date: day,
              checkOut: checkOutDate,
              workHours,
              spanHours,
              overtime,
              status: finalStatus,
              notes: notes || undefined,
            },
          });
        } else {
          attendance = await db.attendance.update({
            where: { id: openSession.id },
            data: {
              companyId: tenant.companyId,
              checkOut: checkOutDate,
              workHours,
              spanHours,
              overtime,
              status: finalStatus,
              notes: notes || undefined,
            },
          });
        }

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
          await repairAttendanceDatesToCheckInDay(
            tenant.companyId,
            latePolicy.timeZone
          );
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
          closedPriorDay: true,
          sessionDate: day.toISOString(),
        });
      }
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
