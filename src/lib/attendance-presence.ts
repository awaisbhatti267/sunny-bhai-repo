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

/** Segments for the current punch only (same-day re-check-in must not inherit prior session time). */
function isSegmentInCurrentSession(
  segmentStartedAt: Date,
  checkIn: Date | null | undefined
) {
  if (!checkIn) return true;
  // 2s skew: segment may be created a tick before checkIn is persisted
  return segmentStartedAt.getTime() >= checkIn.getTime() - 2000;
}

function sumSegmentSeconds(
  segments: {
    startedAt: Date;
    endedAt: Date | null;
    lastHeartbeatAt: Date;
    status?: string;
  }[],
  now: Date
) {
  let total = 0;
  for (const s of segments) {
    total += segmentSeconds(
      s.startedAt,
      s.endedAt,
      s.lastHeartbeatAt,
      now,
      s.status === "OPEN"
    );
  }
  return total;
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
  const sessionSegments = segments.filter((s) =>
    isSegmentInCurrentSession(s.startedAt, attendance?.checkIn)
  );

  const open =
    sessionSegments.find((s) => s.status === "OPEN") ??
    segments.find((s) => s.status === "OPEN") ??
    null;
  const checkedIn = !!(attendance?.checkIn && !attendance?.checkOut);
  const tracking = checkedIn && !!open;
  const paused = checkedIn && !open;

  // Paid session = active presence only (PC off / sleep does not count)
  let spanSeconds: number | null = null;
  if (attendance?.checkIn) {
    const end = attendance.checkOut ?? now;
    spanSeconds = Math.max(
      0,
      Math.floor((end.getTime() - attendance.checkIn.getTime()) / 1000)
    );
  }

  // Current punch only — never carry prior same-day sessions into the live timer
  const activeSeconds = sumSegmentSeconds(sessionSegments, now);

  const active = Math.floor(activeSeconds);
  const sessionSeconds = active;

  return {
    attendance,
    checkedIn,
    tracking,
    paused,
    pauseReason: paused ? ("SLEEP_OR_OFFLINE" as const) : null,
    sessionSeconds,
    activeSeconds: active,
    spanSeconds,
    openSegmentId: open?.id ?? null,
    lastHeartbeatAt: open?.lastHeartbeatAt?.toISOString() ?? null,
    segments: sessionSegments.map((s) => ({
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

  // Close segments past heartbeat grace before extending / opening a new one
  await finalizeStalePresenceSegments(companyId, employeeId);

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
    // Resume after sleep: new OPEN segment; prior closed at lastHeartbeatAt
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

  // Closed segments for THIS check-in only (+ current open)
  const closed = await db.attendancePresenceSegment.findMany({
    where: {
      companyId,
      employeeId,
      attendanceId: attendance.id,
      status: "CLOSED",
      startedAt: { gte: new Date(attendance.checkIn.getTime() - 2000) },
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

  // Paid session = active presence; span kept for audit only
  const spanSeconds = Math.max(
    0,
    Math.floor((now.getTime() - attendance.checkIn.getTime()) / 1000)
  );
  const active = Math.floor(activeSeconds);
  const sessionSeconds = active;

  return {
    ok: true as const,
    paused: false,
    openSegmentId: open.id,
    sessionSeconds,
    activeSeconds: active,
    spanSeconds,
    tracking: true,
    summary: {
      sessionSeconds,
      activeSeconds: active,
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
  const now = new Date();

  // Close every OPEN segment so Work session never continues an old timer
  await db.attendancePresenceSegment.updateMany({
    where: {
      companyId: opts.companyId,
      employeeId: opts.employeeId,
      status: "OPEN",
    },
    data: {
      status: "CLOSED",
      endedAt: now,
      endReason: "CHECKOUT",
    },
  });

  // Fresh punch: detach prior same-day segments from this attendance row so
  // they no longer inflate the live timer (payroll finalize still can sum by day).
  await db.attendancePresenceSegment.updateMany({
    where: {
      companyId: opts.companyId,
      employeeId: opts.employeeId,
      attendanceId: opts.attendanceId,
      status: "CLOSED",
    },
    data: {
      attendanceId: null,
    },
  });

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
 * Close presence segments. Paid hours = active presence only (not wall clock).
 * spanHours kept as check-in → check-out audit; workHours = activeHours.
 * Day total includes prior same-day sessions (segments unlinked on re-check-in).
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

  const dayStart = new Date(opts.checkIn);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setHours(23, 59, 59, 999);

  // This punch + any prior sessions that day (unlinked on re-check-in still count for pay)
  const segments = await db.attendancePresenceSegment.findMany({
    where: {
      companyId: opts.companyId,
      employeeId: opts.employeeId,
      OR: [
        { attendanceId: opts.attendanceId },
        {
          attendanceId: null,
          startedAt: { gte: dayStart, lte: dayEnd },
        },
      ],
    },
  });

  const sessionSegments = segments.filter((s) =>
    isSegmentInCurrentSession(s.startedAt, opts.checkIn)
  );
  const priorSegments = segments.filter(
    (s) => !isSegmentInCurrentSession(s.startedAt, opts.checkIn)
  );

  let thisSessionSeconds = 0;
  for (const s of sessionSegments) {
    const end = s.endedAt ?? s.lastHeartbeatAt;
    thisSessionSeconds += Math.max(
      0,
      (end.getTime() - s.startedAt.getTime()) / 1000
    );
  }

  let priorSeconds = 0;
  for (const s of priorSegments) {
    const end = s.endedAt ?? s.lastHeartbeatAt;
    priorSeconds += Math.max(
      0,
      (end.getTime() - s.startedAt.getTime()) / 1000
    );
  }

  const spanHours =
    (opts.checkOut.getTime() - opts.checkIn.getTime()) / (1000 * 60 * 60);
  const thisSessionHours = thisSessionSeconds / 3600;
  const activeHours = (priorSeconds + thisSessionSeconds) / 3600;
  const { workingHours } = await companyPresenceSettings(opts.companyId);
  const overtime = Math.max(0, activeHours - workingHours);

  await db.attendance.update({
    where: { id: opts.attendanceId },
    data: {
      spanHours,
      activeHours,
      workHours: activeHours,
      overtime,
    },
  });

  return {
    activeHours,
    spanHours,
    overtime,
    workHours: activeHours,
    thisSessionHours,
  };
}
