import { after } from "next/server";
import { db } from "@/lib/db";
import { getCompanyForTenant } from "@/lib/tenant";
import { calcOvertime, hasApprovedLeaveOnDate } from "@/lib/hr-rules";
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
import { parseLocalDateKey } from "@/lib/dates";
import { revalidateModule } from "@/lib/revalidate";
import type { ApiErrorCode } from "@/lib/api-auth";

type PunchFail = {
  ok: false;
  message: string;
  status: number;
  code: ApiErrorCode;
};

type PunchOk<T> = { ok: true; data: T };

function fail(
  message: string,
  status = 400,
  code: ApiErrorCode = "VALIDATION"
): PunchFail {
  return { ok: false, message, status, code };
}

function afterPunch(task: () => Promise<void>) {
  const run = () =>
    void task().catch((err) =>
      console.error("[attendance] background punch work failed", err)
    );
  try {
    after(run);
  } catch {
    run();
  }
}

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

export async function findOpenAttendance(
  companyId: string,
  employeeId: string
) {
  return db.attendance.findFirst({
    where: {
      employeeId,
      companyId,
      checkIn: { not: null },
      checkOut: null,
    },
    orderBy: { checkIn: "desc" },
  });
}

/** Same self clock-in path as POST /api/attendance from the Clock in button. */
export async function selfClockIn(params: {
  companyId: string;
  employeeId: string;
  at?: Date;
  notes?: string | null;
}): Promise<PunchOk<{ attendance: { id: string; status: string; checkIn: Date | null } }> | PunchFail> {
  const at = params.at && !Number.isNaN(params.at.getTime()) ? params.at : new Date();
  const company = await getCompanyForTenant(params.companyId);
  const workingHours = company?.workingHours ?? 8;
  const latePolicy = await getCompanyLatePolicy(params.companyId);
  const todayKey = todayKeyInTimezone(latePolicy.timeZone);
  const day = parseLocalDateKey(todayKey);

  const openSession = await findOpenAttendance(params.companyId, params.employeeId);
  if (openSession?.checkIn) {
    const openDayKey = dateKeyInTimezone(openSession.checkIn, latePolicy.timeZone);
    if (openDayKey === todayKey) {
      return fail(
        "Already checked in. Clock out before checking in again.",
        409,
        "CONFLICT"
      );
    }

    const closeAt = new Date();
    const staleDay = attendanceDayFromCheckIn(
      openSession.checkIn,
      latePolicy.timeZone
    );
    const staleSpan =
      (closeAt.getTime() - openSession.checkIn.getTime()) / (1000 * 60 * 60);
    const staleStatus =
      isLateCheckIn(openSession.checkIn, latePolicy) &&
      (openSession.status === "PRESENT" || !openSession.status)
        ? "LATE"
        : openSession.status || "PRESENT";

    const needsDateFix = openSession.date.getTime() !== staleDay.getTime();
    if (needsDateFix) {
      const conflict = await db.attendance.findFirst({
        where: {
          employeeId: params.employeeId,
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
        companyId: params.companyId,
        ...(needsDateFix ? { date: staleDay } : {}),
        checkOut: closeAt,
        workHours: staleSpan,
        spanHours: staleSpan,
        overtime: calcOvertime(staleSpan, workingHours),
        status: staleStatus,
      },
    });

    await closeOpenPresenceFast({
      companyId: params.companyId,
      employeeId: params.employeeId,
      endedAt: closeAt,
    });
    await finalizePresenceOnCheckOut({
      companyId: params.companyId,
      employeeId: params.employeeId,
      attendanceId: closed.id,
      checkIn: openSession.checkIn,
      checkOut: closeAt,
    });

    afterPunch(async () => {
      const { syncOvertimeFromAttendance } = await import(
        "@/lib/payroll-engine/sync-overtime"
      );
      await syncOvertimeFromAttendance({
        companyId: params.companyId,
        employeeId: params.employeeId,
        attendanceId: closed.id,
        checkIn: openSession.checkIn!,
        checkOut: closeAt,
      });
    });
  }

  if (await hasApprovedLeaveOnDate(params.employeeId, day)) {
    return fail(
      "Cannot mark attendance: employee has approved leave on this date",
      409,
      "CONFLICT"
    );
  }

  let finalStatus = "PRESENT";
  if (isLateCheckIn(at, latePolicy)) finalStatus = "LATE";

  const attendance = await db.attendance.upsert({
    where: {
      employeeId_date: { employeeId: params.employeeId, date: day },
    },
    create: {
      employeeId: params.employeeId,
      companyId: params.companyId,
      date: day,
      checkIn: at,
      checkOut: null,
      workHours: null,
      spanHours: null,
      overtime: null,
      status: finalStatus,
      notes: params.notes || null,
    },
    update: {
      companyId: params.companyId,
      checkIn: at,
      checkOut: null,
      status: finalStatus,
      notes: params.notes || null,
    },
    select: { id: true, status: true, checkIn: true },
  });

  await startPresenceOnCheckIn({
    companyId: params.companyId,
    employeeId: params.employeeId,
    attendanceId: attendance.id,
  });

  afterPunch(async () => {
    await syncTodayAttendanceLateStatuses(params.companyId);
    revalidateModule("attendance");
  });

  return { ok: true, data: { attendance } };
}

/** Same self clock-out path as POST /api/attendance from the Clock out button. */
export async function selfClockOut(params: {
  companyId: string;
  employeeId: string;
  at?: Date;
  notes?: string | null;
}): Promise<
  | PunchOk<{
      attendance: {
        id: string;
        status: string;
        checkIn: Date | null;
        checkOut: Date | null;
        workHours: number | null;
      };
      closedPriorDay: boolean;
      sessionDate: string;
    }>
  | PunchFail
> {
  const at = params.at && !Number.isNaN(params.at.getTime()) ? params.at : new Date();
  const company = await getCompanyForTenant(params.companyId);
  const workingHours = company?.workingHours ?? 8;
  const latePolicy = await getCompanyLatePolicy(params.companyId);

  const openSession = await findOpenAttendance(params.companyId, params.employeeId);
  if (!openSession?.checkIn) {
    return fail("You are not checked in. Clock in first.", 409, "CONFLICT");
  }

  const day = attendanceDayFromCheckIn(openSession.checkIn, latePolicy.timeZone);
  if (await hasApprovedLeaveOnDate(params.employeeId, day)) {
    return fail(
      "Cannot mark attendance: employee has approved leave on this date",
      409,
      "CONFLICT"
    );
  }

  const checkInDate = openSession.checkIn;
  const spanHours = (at.getTime() - checkInDate.getTime()) / (1000 * 60 * 60);
  let finalStatus = openSession.status || "PRESENT";
  if (
    isLateCheckIn(checkInDate, latePolicy) &&
    (finalStatus === "PRESENT" || !finalStatus)
  ) {
    finalStatus = "LATE";
  }

  const needsDateFix = openSession.date.getTime() !== day.getTime();
  if (needsDateFix) {
    const conflict = await db.attendance.findFirst({
      where: {
        employeeId: params.employeeId,
        date: day,
        NOT: { id: openSession.id },
      },
      select: { id: true },
    });
    if (conflict) {
      await db.attendance.delete({ where: { id: conflict.id } });
    }
  }

  const attendance = await db.attendance.update({
    where: { id: openSession.id },
    data: {
      companyId: params.companyId,
      ...(needsDateFix ? { date: day } : {}),
      checkOut: at,
      workHours: spanHours,
      spanHours,
      overtime: calcOvertime(spanHours, workingHours),
      status: finalStatus,
      notes: params.notes || undefined,
    },
    select: {
      id: true,
      status: true,
      checkIn: true,
      checkOut: true,
      workHours: true,
    },
  });

  await closeOpenPresenceFast({
    companyId: params.companyId,
    employeeId: params.employeeId,
    endedAt: at,
  });

  const finalized = await finalizePresenceOnCheckOut({
    companyId: params.companyId,
    employeeId: params.employeeId,
    attendanceId: attendance.id,
    checkIn: checkInDate,
    checkOut: at,
  });

  afterPunch(async () => {
    const { syncOvertimeFromAttendance } = await import(
      "@/lib/payroll-engine/sync-overtime"
    );
    await syncOvertimeFromAttendance({
      companyId: params.companyId,
      employeeId: params.employeeId,
      attendanceId: attendance.id,
      checkIn: checkInDate,
      checkOut: at,
    });
    await repairAttendanceDatesToCheckInDay(
      params.companyId,
      latePolicy.timeZone
    );
    await syncTodayAttendanceLateStatuses(params.companyId);
    revalidateModule("attendance");
  });

  return {
    ok: true,
    data: {
      attendance: {
        ...attendance,
        workHours: finalized.workHours,
      },
      closedPriorDay: true,
      sessionDate: day.toISOString(),
    },
  };
}
