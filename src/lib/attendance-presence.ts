import { db } from "@/lib/db";
import { startOfLocalDay } from "@/lib/dates";
import {
  DEFAULT_HEARTBEAT_GRACE_SEC,
  DEFAULT_IDLE_MINUTES,
} from "@/lib/attendance-presence-constants";

export type PresenceEndReason =
  | "SLEEP_OR_OFFLINE"
  | "TAB_CLOSE"
  | "IDLE"
  | "CHECKOUT"
  | "MANUAL_PAUSE";

function startOfLocalDayCompat(d = new Date()) {
  return startOfLocalDay(d);
}

async function resolveActiveAttendance(
  companyId: string,
  employeeId: string,
  _day: Date
) {
  const { findTodayOrOpenAttendance } = await import("@/lib/attendance-today");
  const { getCompanyLatePolicy } = await import("@/lib/attendance-late");
  const policy = await getCompanyLatePolicy(companyId);
  return findTodayOrOpenAttendance(employeeId, policy.timeZone);
}

const presenceSettingsCache = new Map<
  string,
  { at: number; value: { graceSec: number; idleMinutes: number; workingHours: number } }
>();

async function companyPresenceSettings(companyId: string) {
  const hit = presenceSettingsCache.get(companyId);
  if (hit && Date.now() - hit.at < 60_000) return hit.value;

  const c = await db.company.findUnique({
    where: { id: companyId },
    select: {
      presenceHeartbeatGraceSec: true,
      presenceIdleMinutes: true,
      workingHours: true,
    },
  });
  const value = {
    graceSec: c?.presenceHeartbeatGraceSec ?? DEFAULT_HEARTBEAT_GRACE_SEC,
    idleMinutes: c?.presenceIdleMinutes ?? DEFAULT_IDLE_MINUTES,
    workingHours: c?.workingHours ?? 8,
  };
  presenceSettingsCache.set(companyId, { at: Date.now(), value });
  return value;
}

/** Close OPEN segments whose last heartbeat is older than grace (laptop sleep/shutdown). */
export async function finalizeStalePresenceSegments(
  companyId: string,
  employeeId: string,
  now = new Date()
) {
  const { graceSec } = await companyPresenceSettings(companyId);
  const cutoff = new Date(now.getTime() - graceSec * 1000);

  const stale = await db.attendancePresenceSegment.findMany({
    where: {
      companyId,
      employeeId,
      status: "OPEN",
      lastHeartbeatAt: { lt: cutoff },
    },
  });

  for (const seg of stale) {
    const endedAt = seg.lastHeartbeatAt;
    if (endedAt.getTime() <= seg.startedAt.getTime()) {
      await db.attendancePresenceSegment.update({
        where: { id: seg.id },
        data: {
          status: "CLOSED",
          endedAt: seg.startedAt,
          endReason: "SLEEP_OR_OFFLINE",
        },
      });
      continue;
    }
    await db.attendancePresenceSegment.update({
      where: { id: seg.id },
      data: {
        status: "CLOSED",
        endedAt,
        endReason: "SLEEP_OR_OFFLINE",
      },
    });
  }

  return stale.length;
}

function segmentSeconds(
  startedAt: Date,
  endedAt: Date | null,
  lastHeartbeatAt: Date,
  now: Date,
  open: boolean
) {
  const end = open
    ? new Date(Math.min(now.getTime(), lastHeartbeatAt.getTime() + 1000))
    : endedAt ?? lastHeartbeatAt;
  return Math.max(0, (end.getTime() - startedAt.getTime()) / 1000);
}

export async function getTodayPresenceSummary(
  companyId: string,
  employeeId: string
) {
  await finalizeStalePresenceSegments(companyId, employeeId);

  const day = startOfLocalDayCompat();
  const attendance = await resolveActiveAttendance(companyId, employeeId, day);

  const segments = attendance
    ? await db.attendancePresenceSegment.findMany({
        where: {
          companyId,
          employeeId,
          attendanceId: attendance.id,
        },
        orderBy: { startedAt: "asc" },
      })
    : [];

  const now = new Date();
  let activeSeconds = 0;
  for (const s of segments) {
    activeSeconds += segmentSeconds(
      s.startedAt,
      s.endedAt,
      s.lastHeartbeatAt,
      now,
      s.status === "OPEN"
    );
  }

  const open = segments.find((s) => s.status === "OPEN") ?? null;
  const checkedIn = !!(attendance?.checkIn && !attendance?.checkOut);
  const tracking = checkedIn && !!open;
  const paused = checkedIn && !open;

  // Work session display = wall clock from THIS attendance check-in only
  let spanSeconds: number | null = null;
  if (attendance?.checkIn) {
    const end = attendance.checkOut ?? now;
    spanSeconds = Math.max(
      0,
      Math.floor((end.getTime() - attendance.checkIn.getTime()) / 1000)
    );
  }

  const sessionSeconds = spanSeconds ?? Math.floor(activeSeconds);

  return {
    attendance,
    checkedIn,
    tracking,
    paused,
    pauseReason: paused ? ("SLEEP_OR_OFFLINE" as const) : null,
    sessionSeconds,
    activeSeconds: sessionSeconds,
    spanSeconds,
    openSegmentId: open?.id ?? null,
    lastHeartbeatAt: open?.lastHeartbeatAt?.toISOString() ?? null,
    segments: segments.map((s) => ({
      id: s.id,
      startedAt: s.startedAt.toISOString(),
      endedAt: s.endedAt?.toISOString() ?? null,
      status: s.status,
      endReason: s.endReason,
      lastHeartbeatAt: s.lastHeartbeatAt.toISOString(),
    })),
  };
}

/**
 * Lightweight heartbeat — only stamps lastHeartbeatAt.
 * Avoids full presence summary (many Tokyo RTT queries) so dashboard stays responsive.
 */
export async function heartbeatPresence(opts: {
  companyId: string;
  employeeId: string;
  idleMs?: number | null;
}) {
  const { companyId, employeeId } = opts;
  const day = startOfLocalDayCompat();
  const attendance = await resolveActiveAttendance(companyId, employeeId, day);

  if (!attendance?.checkIn || attendance.checkOut) {
    return {
      ok: false as const,
      error: "Not checked in",
      sessionSeconds: 0,
      activeSeconds: 0,
      spanSeconds: null as number | null,
      tracking: false,
      paused: false,
      openSegmentId: null as string | null,
    };
  }

  const now = new Date();
  let open = await db.attendancePresenceSegment.findFirst({
    where: { companyId, employeeId, status: "OPEN" },
    orderBy: { startedAt: "desc" },
    select: {
      id: true,
      startedAt: true,
      lastHeartbeatAt: true,
      attendanceId: true,
    },
  });

  if (open) {
    await db.attendancePresenceSegment.update({
      where: { id: open.id },
      data: { lastHeartbeatAt: now },
    });
  } else {
    open = await db.attendancePresenceSegment.create({
      data: {
        companyId,
        employeeId,
        attendanceId: attendance.id,
        startedAt: now,
        lastHeartbeatAt: now,
        status: "OPEN",
      },
      select: {
        id: true,
        startedAt: true,
        lastHeartbeatAt: true,
        attendanceId: true,
      },
    });
  }

  // Closed segments once + current open — cheaper than full getTodayPresenceSummary
  const closed = await db.attendancePresenceSegment.findMany({
    where: {
      companyId,
      employeeId,
      attendanceId: attendance.id,
      status: "CLOSED",
    },
    select: { startedAt: true, endedAt: true, lastHeartbeatAt: true },
  });

  let activeSeconds = 0;
  for (const s of closed) {
    activeSeconds += segmentSeconds(
      s.startedAt,
      s.endedAt,
      s.lastHeartbeatAt,
      now,
      false
    );
  }
  activeSeconds += segmentSeconds(
    open.startedAt,
    null,
    now,
    now,
    true
  );

  // Work session = wall clock from this check-in (matches card / today summary)
  const spanSeconds = Math.max(
    0,
    Math.floor((now.getTime() - attendance.checkIn.getTime()) / 1000)
  );
  const sessionSeconds = spanSeconds;

  return {
    ok: true as const,
    paused: false,
    openSegmentId: open.id,
    sessionSeconds,
    activeSeconds: Math.floor(activeSeconds),
    spanSeconds,
    tracking: true,
    summary: {
      sessionSeconds,
      activeSeconds: Math.floor(activeSeconds),
      spanSeconds,
      tracking: true,
      paused: false,
      pauseReason: null,
      segments: [] as [],
    },
  };
}

export async function pausePresence(opts: {
  companyId: string;
  employeeId: string;
  reason: PresenceEndReason;
}) {
  const { companyId, employeeId, reason } = opts;

  const day = startOfLocalDayCompat();
  const attendance = await db.attendance.findUnique({
    where: { employeeId_date: { employeeId, date: day } },
    select: { checkIn: true, checkOut: true },
  });

  if (
    attendance?.checkIn &&
    !attendance.checkOut &&
    (reason === "TAB_CLOSE" || reason === "IDLE")
  ) {
    return 0;
  }

  const now = new Date();
  const open = await db.attendancePresenceSegment.findMany({
    where: { companyId, employeeId, status: "OPEN" },
  });

  for (const seg of open) {
    const endedAt =
      reason === "SLEEP_OR_OFFLINE" || reason === "TAB_CLOSE"
        ? seg.lastHeartbeatAt
        : now;
    const end =
      endedAt.getTime() < seg.startedAt.getTime() ? seg.startedAt : endedAt;
    await db.attendancePresenceSegment.update({
      where: { id: seg.id },
      data: {
        status: "CLOSED",
        endedAt: end,
        endReason: reason,
      },
    });
  }

  return open.length;
}

export async function startPresenceOnCheckIn(opts: {
  companyId: string;
  employeeId: string;
  attendanceId: string;
}) {
  // Close every OPEN segment so Work session never continues an old timer
  await db.attendancePresenceSegment.updateMany({
    where: {
      companyId: opts.companyId,
      employeeId: opts.employeeId,
      status: "OPEN",
    },
    data: {
      status: "CLOSED",
      endedAt: new Date(),
      endReason: "CHECKOUT",
    },
  });

  const now = new Date();
  return db.attendancePresenceSegment.create({
    data: {
      companyId: opts.companyId,
      employeeId: opts.employeeId,
      attendanceId: opts.attendanceId,
      startedAt: now,
      lastHeartbeatAt: now,
      status: "OPEN",
    },
  });
}

/**
 * Close presence segments. Display hours = wall clock (check-in → check-out).
 * activeHours kept for analytics; workHours mirrors span so lists match the card.
 */
export async function finalizePresenceOnCheckOut(opts: {
  companyId: string;
  employeeId: string;
  attendanceId: string;
  checkIn: Date;
  checkOut: Date;
}) {
  await pausePresence({
    companyId: opts.companyId,
    employeeId: opts.employeeId,
    reason: "CHECKOUT",
  });

  const segments = await db.attendancePresenceSegment.findMany({
    where: {
      companyId: opts.companyId,
      employeeId: opts.employeeId,
      OR: [
        { attendanceId: opts.attendanceId },
        {
          attendanceId: null,
          startedAt: { gte: opts.checkIn },
        },
      ],
    },
  });

  let activeSeconds = 0;
  for (const s of segments) {
    const end = s.endedAt ?? s.lastHeartbeatAt;
    activeSeconds += Math.max(
      0,
      (end.getTime() - s.startedAt.getTime()) / 1000
    );
  }

  const spanHours =
    (opts.checkOut.getTime() - opts.checkIn.getTime()) / (1000 * 60 * 60);
  const activeHours = activeSeconds / 3600;
  const { workingHours } = await companyPresenceSettings(opts.companyId);
  // Overtime from wall-clock span (same as what employee sees on the card)
  const overtime = Math.max(0, spanHours - workingHours);

  await db.attendance.update({
    where: { id: opts.attendanceId },
    data: {
      spanHours,
      activeHours,
      workHours: spanHours,
      overtime,
    },
  });

  return { activeHours, spanHours, overtime };
}
