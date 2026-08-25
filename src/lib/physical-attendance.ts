import { randomBytes } from "crypto";
import { db } from "@/lib/db";

/** Physical office shift defaults (09:00–19:00 = 10h). */
export const PHYSICAL_SHIFT_START_MIN = 9 * 60; // 09:00
export const PHYSICAL_SHIFT_END_MIN = 19 * 60; // 19:00
export const PHYSICAL_EXPECTED_HOURS = 10;
export const PHYSICAL_LATE_GRACE_MIN = 15; // after 09:15 = LATE

export function dayStart(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

export function calcPhysicalStatus(checkIn: Date | null, checkOut: Date | null): {
  workHours: number | null;
  status: string;
} {
  if (!checkIn) {
    return { workHours: null, status: "ABSENT" };
  }

  let workHours: number | null = null;
  if (checkOut && checkOut > checkIn) {
    workHours =
      Math.round(((checkOut.getTime() - checkIn.getTime()) / 36e5) * 100) / 100;
  }

  const inMin = minutesOfDay(checkIn);
  const late = inMin > PHYSICAL_SHIFT_START_MIN + PHYSICAL_LATE_GRACE_MIN;

  if (!checkOut) {
    return { workHours, status: late ? "LATE" : "INCOMPLETE" };
  }

  const outMin = minutesOfDay(checkOut);
  const shortDay =
    (workHours ?? 0) < PHYSICAL_EXPECTED_HOURS - 0.5 ||
    outMin < PHYSICAL_SHIFT_END_MIN - 30;

  if (late && shortDay) return { workHours, status: "HALF_DAY" };
  if (late) return { workHours, status: "LATE" };
  if (shortDay) return { workHours, status: "INCOMPLETE" };
  return { workHours, status: "PRESENT" };
}

export function newDeviceAuthKey(): string {
  return randomBytes(16).toString("hex");
}

export type IngestPunchInput = {
  companyId: string;
  deviceId?: string | null;
  biometricPin: string;
  punchedAt: Date;
  punchType?: string;
  verifyMode?: string | null;
  rawLine?: string | null;
  source?: "BIOMETRIC" | "MANUAL" | "SIMULATE";
};

/** Store raw punch + upsert PhysicalAttendance (does not touch web Attendance). */
export async function ingestBiometricPunch(input: IngestPunchInput) {
  const pin = input.biometricPin.trim();
  if (!pin) throw new Error("Empty biometric PIN");

  const punchedAt = input.punchedAt;
  const day = dayStart(punchedAt);

  const employee = await db.employee.findFirst({
    where: {
      status: "ACTIVE",
      user: { companyId: input.companyId },
      OR: [{ biometricPin: pin }, { empCode: pin }],
    },
    select: { id: true, empCode: true, firstName: true, lastName: true },
  });

  const punch = await db.biometricPunch.create({
    data: {
      companyId: input.companyId,
      deviceId: input.deviceId ?? null,
      biometricPin: pin,
      punchedAt,
      punchType: input.punchType ?? "UNKNOWN",
      verifyMode: input.verifyMode ?? null,
      employeeId: employee?.id ?? null,
      matched: !!employee,
      rawLine: input.rawLine ?? null,
    },
  });

  if (!employee) {
    return { punch, physical: null, matched: false as const };
  }

  const existing = await db.physicalAttendance.findUnique({
    where: {
      employeeId_date: { employeeId: employee.id, date: day },
    },
  });

  let checkIn = existing?.checkIn ?? null;
  let checkOut = existing?.checkOut ?? null;

  const type = (input.punchType ?? "UNKNOWN").toUpperCase();
  if (type === "OUT") {
    if (!checkIn || punchedAt < checkIn) checkIn = checkIn ?? punchedAt;
    checkOut = !checkOut || punchedAt > checkOut ? punchedAt : checkOut;
  } else if (type === "IN") {
    if (!checkIn || punchedAt < checkIn) checkIn = punchedAt;
  } else {
    // Unknown: first = in, later = out
    if (!checkIn) checkIn = punchedAt;
    else if (punchedAt > checkIn) checkOut = punchedAt;
  }

  const { workHours, status } = calcPhysicalStatus(checkIn, checkOut);
  const source = input.source ?? "BIOMETRIC";

  const physical = await db.physicalAttendance.upsert({
    where: {
      employeeId_date: { employeeId: employee.id, date: day },
    },
    create: {
      companyId: input.companyId,
      employeeId: employee.id,
      date: day,
      checkIn,
      checkOut,
      workHours,
      expectedHours: PHYSICAL_EXPECTED_HOURS,
      status,
      source,
      deviceId: input.deviceId ?? null,
    },
    update: {
      checkIn,
      checkOut,
      workHours,
      status,
      deviceId: input.deviceId ?? existing?.deviceId ?? null,
      source: existing?.source === "MANUAL" ? "MANUAL" : source,
    },
  });

  await db.biometricPunch.update({
    where: { id: punch.id },
    data: { physicalAttendanceId: physical.id },
  });

  return { punch, physical, matched: true as const, employee };
}

/** Parse ZKTeco ATTLOG body lines: PIN\tTime\tStatus\tVerify\t... */
export function parseAttLogBody(body: string): {
  pin: string;
  punchedAt: Date;
  punchType: string;
  verifyMode: string;
  rawLine: string;
}[] {
  const lines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const out: {
    pin: string;
    punchedAt: Date;
    punchType: string;
    verifyMode: string;
    rawLine: string;
  }[] = [];

  for (const line of lines) {
    const parts = line.split("\t");
    if (parts.length < 2) continue;
    const pin = parts[0]?.trim();
    const timeStr = parts[1]?.trim();
    if (!pin || !timeStr) continue;
    const punchedAt = new Date(timeStr.replace(" ", "T"));
    if (Number.isNaN(punchedAt.getTime())) continue;

    // ZK status: 0 check-in, 1 check-out (common)
    const statusCode = parts[2]?.trim() ?? "";
    let punchType = "UNKNOWN";
    if (statusCode === "0" || statusCode === "4") punchType = "IN";
    else if (statusCode === "1" || statusCode === "5") punchType = "OUT";

    const verifyCode = parts[3]?.trim() ?? "";
    let verifyMode = "UNKNOWN";
    if (verifyCode === "1") verifyMode = "FINGER";
    else if (verifyCode === "3" || verifyCode === "4") verifyMode = "CARD";
    else if (verifyCode === "15") verifyMode = "FACE";

    out.push({ pin, punchedAt, punchType, verifyMode, rawLine: line });
  }
  return out;
}
