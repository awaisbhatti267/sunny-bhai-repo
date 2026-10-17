import { db } from "@/lib/db";
import { calcOvertime } from "@/lib/hr-rules";
import { getCompanyLatePolicy, isLateCheckIn } from "@/lib/attendance-late";
import {
  PHYSICAL_EXPECTED_HOURS,
  calcPhysicalStatus,
  dayStart,
} from "@/lib/physical-attendance";
import { combineDateAndTimeInTimezone } from "@/lib/timezone-display";
import { toLocalDateKey } from "@/lib/dates";

export const REGULARIZATION_REASONS = [
  {
    value: "SYSTEM_ISSUE",
    label: "System / app was slow or incomplete",
  },
  {
    value: "SEMINAR",
    label: "Seminar / training (laptop off)",
  },
  {
    value: "OFFICIAL_DUTY",
    label: "Official duty / meeting off-desk",
  },
  {
    value: "MANAGER_DIRECTED",
    label: "Manager / TL directed (laptop off)",
  },
  {
    value: "MISSED_PUNCH",
    label: "Missed punch / forgot clock",
  },
  { value: "OTHER", label: "Other (explain below)" },
] as const;

export type RegularizationReason =
  (typeof REGULARIZATION_REASONS)[number]["value"];

function parseAttachments(raw: string): string[] {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v)
      ? v.filter((x) => typeof x === "string" && x.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function attachmentsToJson(urls: string[]): string {
  return JSON.stringify(urls.slice(0, 5));
}

export { parseAttachments };

/** Apply approved regularization to web and/or physical attendance. */
export async function applyRegularizationApproval(requestId: string) {
  const req = await db.attendanceRegularizationRequest.findUnique({
    where: { id: requestId },
  });
  if (!req || req.status !== "APPROVED") {
    throw new Error("Request not approved");
  }

  const day = dayStart(req.date);
  const latePolicyEarly = await getCompanyLatePolicy(req.companyId);
  const dateKey = toLocalDateKey(day);
  let checkIn = combineDateAndTimeInTimezone(
    dateKey,
    req.requestedCheckIn,
    latePolicyEarly.timeZone
  );
  let checkOut = combineDateAndTimeInTimezone(
    dateKey,
    req.requestedCheckOut,
    latePolicyEarly.timeZone
  );

  // If only credit hours and one side missing, expand around existing or defaults
  const existingWeb = await db.attendance.findUnique({
    where: {
      employeeId_date: { employeeId: req.employeeId, date: day },
    },
  });

  if (!checkIn && existingWeb?.checkIn) checkIn = existingWeb.checkIn;
  if (!checkOut && existingWeb?.checkOut) checkOut = existingWeb.checkOut;

  if (!checkIn && !checkOut && req.creditHours && req.creditHours > 0) {
    // Credit hours only: keep existing in, extend out (or invent 09:00 + credit)
    checkIn =
      existingWeb?.checkIn ??
      combineDateAndTimeInTimezone(dateKey, "09:00", latePolicyEarly.timeZone);
    const base = checkIn!;
    checkOut = new Date(base.getTime() + req.creditHours * 36e5);
    if (existingWeb?.checkOut && existingWeb.checkOut > checkOut) {
      checkOut = existingWeb.checkOut;
    }
  }

  if (req.creditHours && checkIn && checkOut) {
    const span = (checkOut.getTime() - checkIn.getTime()) / 36e5;
    if (span + 0.01 < req.creditHours) {
      checkOut = new Date(checkIn.getTime() + req.creditHours * 36e5);
    }
  }

  const applyWeb = req.applyTo === "WEB" || req.applyTo === "BOTH";
  const applyPhysical =
    req.applyTo === "PHYSICAL" || req.applyTo === "BOTH";

  const noteBit = `Regularization approved (${req.reasonType}): ${req.reasonText.slice(0, 120)}`;

  if (applyWeb && (checkIn || checkOut || existingWeb)) {
    const inT = checkIn ?? existingWeb?.checkIn ?? null;
    const outT = checkOut ?? existingWeb?.checkOut ?? null;
    let workHours: number | null = null;
    if (inT && outT && outT > inT) {
      workHours =
        Math.round(((outT.getTime() - inT.getTime()) / 36e5) * 100) / 100;
    }
    let status = existingWeb?.status ?? "PRESENT";
    if (inT && isLateCheckIn(inT, latePolicyEarly)) status = "LATE";
    else if (inT) status = "PRESENT";

    const company = await db.company.findUnique({
      where: { id: req.companyId },
      select: { workingHours: true },
    });
    const workingHours = company?.workingHours ?? 8;
    const overtime =
      workHours != null ? calcOvertime(workHours, workingHours) : null;

    await db.attendance.upsert({
      where: {
        employeeId_date: { employeeId: req.employeeId, date: day },
      },
      create: {
        employeeId: req.employeeId,
        date: day,
        checkIn: inT,
        checkOut: outT,
        workHours,
        spanHours: workHours,
        activeHours: workHours,
        status,
        overtime: overtime ?? undefined,
        notes: noteBit,
      },
      update: {
        checkIn: inT ?? undefined,
        checkOut: outT ?? undefined,
        workHours: workHours ?? undefined,
        spanHours: workHours ?? undefined,
        activeHours: workHours ?? undefined,
        status,
        overtime: overtime ?? undefined,
        notes: existingWeb?.notes
          ? `${existingWeb.notes}\n${noteBit}`
          : noteBit,
      },
    });
  }

  if (applyPhysical && (checkIn || checkOut)) {
    const existingPhys = await db.physicalAttendance.findUnique({
      where: {
        employeeId_date: { employeeId: req.employeeId, date: day },
      },
    });
    const inT = checkIn ?? existingPhys?.checkIn ?? null;
    const outT = checkOut ?? existingPhys?.checkOut ?? null;
    const { workHours, status } = calcPhysicalStatus(inT, outT);

    await db.physicalAttendance.upsert({
      where: {
        employeeId_date: { employeeId: req.employeeId, date: day },
      },
      create: {
        companyId: req.companyId,
        employeeId: req.employeeId,
        date: day,
        checkIn: inT,
        checkOut: outT,
        workHours,
        expectedHours: PHYSICAL_EXPECTED_HOURS,
        status,
        source: "MANUAL",
        notes: noteBit,
      },
      update: {
        checkIn: inT ?? undefined,
        checkOut: outT ?? undefined,
        workHours: workHours ?? undefined,
        status,
        notes: existingPhys?.notes
          ? `${existingPhys.notes}\n${noteBit}`
          : noteBit,
      },
    });
  }
}
