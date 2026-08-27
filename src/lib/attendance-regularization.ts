import { db } from "@/lib/db";
import { calcOvertime } from "@/lib/hr-rules";
import { getCompanyLatePolicy, isLateCheckIn } from "@/lib/attendance-late";
import {
  PHYSICAL_EXPECTED_HOURS,
  calcPhysicalStatus,
  dayStart,
} from "@/lib/physical-attendance";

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

function combineDateTime(day: Date, time?: string | null): Date | null {
  if (!time) return null;
  if (time.includes("T") || time.length > 10) return new Date(time);
  const y = day.getFullYear();
  const m = String(day.getMonth() + 1).padStart(2, "0");
  const d = String(day.getDate()).padStart(2, "0");
  const t = time.length === 5 ? `${time}:00` : time;
  return new Date(`${y}-${m}-${d}T${t}`);
}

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
  let checkIn = combineDateTime(day, req.requestedCheckIn);
  let checkOut = combineDateTime(day, req.requestedCheckOut);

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
    checkIn = existingWeb?.checkIn ?? combineDateTime(day, "09:00");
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
    const latePolicy = await getCompanyLatePolicy(req.companyId);
    if (inT && isLateCheckIn(inT, latePolicy)) status = "LATE";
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
