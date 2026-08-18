import { db } from "@/lib/db";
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

function startOfLocalDay(d = new Date()) {
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  return day;
}

async function companyPresenceSettings(companyId: string) {
  const c = await db.company.findUnique({
    where: { id: companyId },
    select: {
      presenceHeartbeatGraceSec: true,
      presenceIdleMinutes: true,
      workingHours: true,
    },
  });
  return {
    graceSec: c?.presenceHeartbeatGraceSec ?? DEFAULT_HEARTBEAT_GRACE_SEC,
    idleMinutes: c?.presenceIdleMinutes ?? DEFAULT_IDLE_MINUTES,
    workingHours: c?.workingHours ?? 8,
  };
}

/** Close OPEN segments whose last heartbeat is older than grace (laptop sleep/off). */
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

  const day = startOfLocalDay();
  const attendance = await db.attendance.findUnique({
    where: { employeeId_date: { employeeId, date: day } },
  });

  const segments = await db.attendancePresenceSegment.findMany({
    where: {
      companyId,
      employeeId,
      startedAt: { gte: day },
    },
    orderBy: { startedAt: "asc" },
  });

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

  let spanSeconds: number | null = null;
  if (attendance?.checkIn) {
    const end = attendance.checkOut ?? now;
    spanSeconds = Math.max(
      0,
      (end.getTime() - attendance.checkIn.getTime()) / 1000
    );
  }

  return {
    attendance,
    checkedIn,
    tracking,
    paused: checkedIn && !open,
    pauseReason: checkedIn && !open ? ("SLEEP_OR_OFFLINE" as const) : null,
    activeSeconds: Math.floor(activeSeconds),
    spanSeconds: spanSeconds != null ? Math.floor(spanSeconds) : null,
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

/** Start or keep an OPEN segment while employee is checked in. */
export async function heartbeatPresence(opts: {
  companyId: string;
  employeeId: string;
  idleMs?: number | null;
}) {
  const { companyId, employeeId, idleMs } = opts;
  await finalizeStalePresenceSegments(companyId, employeeId);

  const day = startOfLocalDay();
  const attendance = await db.attendance.findUnique({
    where: { employeeId_date: { employeeId, date: day } },
  });

  if (!attendance?.checkIn || attendance.checkOut) {
    return {
      ok: false as const,
      error: "Not checked in",
      summary: await getTodayPresenceSummary(companyId, employeeId),
    };
  }

  const { idleMinutes } = await companyPresenceSettings(companyId);
  const idleLimitMs = idleMinutes * 60 * 1000;
  if (idleMs != null && idleMs >= idleLimitMs) {
    await pausePresence({
      companyId,
      employeeId,
      reason: "IDLE",
    });
    return {
      ok: true as const,
      paused: true as const,
      summary: await getTodayPresenceSummary(companyId, employeeId),
    };
  }

  const now = new Date();
  let open = await db.attendancePresenceSegment.findFirst({
    where: { companyId, employeeId, status: "OPEN" },
    orderBy: { startedAt: "desc" },
  });

  if (open) {
    open = await db.attendancePresenceSegment.update({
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
    });
  }

  return {
    ok: true as const,
    paused: false as const,
    openSegmentId: open.id,
    summary: await getTodayPresenceSummary(companyId, employeeId),
  };
}

export async function pausePresence(opts: {
  companyId: string;
  employeeId: string;
  reason: PresenceEndReason;
}) {
  const { companyId, employeeId, reason } = opts;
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
  await pausePresence({
    companyId: opts.companyId,
    employeeId: opts.employeeId,
    reason: "MANUAL_PAUSE",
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

/** Close all segments and write activeHours / workHours on attendance. */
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

  const day = startOfLocalDay(opts.checkIn);
  const segments = await db.attendancePresenceSegment.findMany({
    where: {
      companyId: opts.companyId,
      employeeId: opts.employeeId,
      startedAt: { gte: day },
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

  return { activeHours, spanHours, overtime };
}
