import { db } from "@/lib/db";
import { parseLocalDateKey } from "@/lib/dates";
import {
  REGULARIZATION_REASONS,
  attachmentsToJson,
  type RegularizationReason,
} from "@/lib/attendance-regularization";
import {
  canSubmitProfileChangeRequest,
  hasMeaningfulChange,
  normalizeProposed,
  profileRequestNeedsSuperAdmin,
  snapshotEmployeeProfile,
  type ProfileChangeFields,
} from "@/lib/profile-change-request";
import { revalidateModule } from "@/lib/revalidate";
import type { ApiErrorCode } from "@/lib/api-auth";

export type EssFail = {
  ok: false;
  message: string;
  status: number;
  code: ApiErrorCode;
};

export type EssOk<T> = { ok: true; data: T };

const REASON_VALUES = new Set(
  REGULARIZATION_REASONS.map((r) => r.value)
);

function asDateKey(raw: string) {
  const trimmed = raw.trim();
  const iso = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return iso ? iso[1] : trimmed;
}

function fail(
  message: string,
  status = 400,
  code: ApiErrorCode = "VALIDATION"
): EssFail {
  return { ok: false, message, status, code };
}

/** Same create path as POST /api/attendance/regularization. */
export async function submitRegularization(params: {
  companyId: string;
  employeeId: string;
  date: string;
  reasonType: string;
  reasonText: string;
  requestedCheckIn?: string | null;
  requestedCheckOut?: string | null;
  creditHours?: number | null;
  applyTo?: "WEB" | "PHYSICAL" | "BOTH";
  attachmentUrls?: string[];
}): Promise<EssOk<{ id: string }> | EssFail> {
  const reasonType = params.reasonType.trim().toUpperCase();
  if (!REASON_VALUES.has(reasonType as RegularizationReason)) {
    return fail("Pick a valid regularization reason");
  }
  const reasonText = params.reasonText.trim();
  if (reasonText.length < 10) {
    return fail("Explain the missed punch in at least 10 characters");
  }
  const day = parseLocalDateKey(asDateKey(params.date));
  if (Number.isNaN(day.getTime())) {
    return fail("Invalid date");
  }
  const maxPast = new Date();
  maxPast.setDate(maxPast.getDate() - 14);
  maxPast.setHours(0, 0, 0, 0);
  if (day < maxPast) {
    return fail("Can only request for the last 14 days");
  }
  const inAt = params.requestedCheckIn?.trim() || null;
  const outAt = params.requestedCheckOut?.trim() || null;
  const creditHours =
    params.creditHours != null && Number.isFinite(params.creditHours)
      ? params.creditHours
      : null;
  if (!inAt && !outAt && !creditHours) {
    return fail("Provide check-in/out times and/or credit hours");
  }
  if (inAt && !/^\d{2}:\d{2}$/.test(inAt)) {
    return fail("Check-in must be HH:MM");
  }
  if (outAt && !/^\d{2}:\d{2}$/.test(outAt)) {
    return fail("Check-out must be HH:MM");
  }
  if (creditHours != null && (creditHours < 0 || creditHours > 12)) {
    return fail("Credit hours must be between 0 and 12");
  }

  const pending = await db.attendanceRegularizationRequest.findFirst({
    where: { employeeId: params.employeeId, date: day, status: "PENDING" },
    select: { id: true },
  });
  if (pending) {
    return fail("You already have a pending request for this date", 409, "CONFLICT");
  }

  const created = await db.attendanceRegularizationRequest.create({
    data: {
      companyId: params.companyId,
      employeeId: params.employeeId,
      date: day,
      reasonType,
      reasonText,
      requestedCheckIn: inAt,
      requestedCheckOut: outAt,
      creditHours,
      applyTo: params.applyTo ?? "WEB",
      attachmentUrls: attachmentsToJson(params.attachmentUrls ?? []),
      status: "PENDING",
    },
    select: { id: true },
  });
  revalidateModule("attendance", [
    "/dashboard/attendance",
    "/dashboard/attendance/regularization",
  ]);
  return { ok: true, data: created };
}

/** Same create path as POST /api/expense. */
export async function submitExpenseClaim(params: {
  companyId: string;
  employeeId: string;
  title: string;
  amount: number;
  category?: string | null;
  currency?: string | null;
  expenseDate?: string | null;
  description?: string | null;
  receipt?: string | null;
}): Promise<EssOk<{ id: string }> | EssFail> {
  const title = params.title.trim();
  if (!title) return fail("Title required");
  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    return fail("Amount must be greater than 0");
  }
  const claimDate = params.expenseDate
    ? parseLocalDateKey(asDateKey(params.expenseDate))
    : new Date();
  if (Number.isNaN(claimDate.getTime())) {
    return fail("Invalid expense date");
  }
  const claim = await db.expenseClaim.create({
    data: {
      employeeId: params.employeeId,
      companyId: params.companyId,
      category: params.category?.trim() || "OTHER",
      title,
      amount: params.amount,
      currency: params.currency?.trim() || "PKR",
      claimDate,
      description: params.description?.trim() || null,
      receiptUrl: params.receipt?.trim() || null,
      status: "PENDING",
    },
    select: { id: true },
  });
  revalidateModule("expense", ["/dashboard"]);
  return { ok: true, data: claim };
}

/** Same create path as POST /api/travel. */
export async function submitTravelRequest(params: {
  companyId: string;
  employeeId: string;
  destination: string;
  departureDate: string;
  returnDate?: string | null;
  purpose?: string | null;
  transport?: string | null;
  accommodation?: string | null;
  estimatedCost?: number | null;
  notes?: string | null;
}): Promise<EssOk<{ id: string }> | EssFail> {
  const destination = params.destination.trim();
  if (!destination) return fail("Destination required");
  const dep = parseLocalDateKey(asDateKey(params.departureDate));
  if (Number.isNaN(dep.getTime())) {
    return fail("Departure date required");
  }
  const ret = params.returnDate
    ? parseLocalDateKey(asDateKey(params.returnDate))
    : null;
  if (ret && Number.isNaN(ret.getTime())) {
    return fail("Invalid return date");
  }
  const travel = await db.travelRequest.create({
    data: {
      employeeId: params.employeeId,
      companyId: params.companyId,
      destination,
      purpose: params.purpose?.trim() || "",
      departureDate: dep,
      departDate: dep,
      returnDate: ret && !Number.isNaN(ret.getTime()) ? ret : null,
      transport: params.transport?.trim() || null,
      accommodation: params.accommodation?.trim() || null,
      estimatedCost:
        params.estimatedCost != null && Number.isFinite(params.estimatedCost)
          ? params.estimatedCost
          : null,
      notes: params.notes?.trim() || null,
      status: "PENDING",
    },
    select: { id: true },
  });
  revalidateModule("travel", ["/dashboard"]);
  return { ok: true, data: travel };
}

/** Same create path as POST /api/tickets. */
export async function submitTicket(params: {
  companyId: string;
  employeeId: string;
  category: string;
  title: string;
  description: string;
  priority?: string | null;
}): Promise<EssOk<{ id: string }> | EssFail> {
  const category = params.category.trim();
  const title = params.title.trim();
  const description = params.description.trim();
  if (!category) return fail("Category required");
  if (!title) return fail("Title required");
  if (!description) return fail("Description required");
  if (description.length > 5000) {
    return fail("Description must be at most 5000 characters");
  }
  const ticket = await db.ticket.create({
    data: {
      employeeId: params.employeeId,
      companyId: params.companyId,
      category,
      title,
      description,
      priority: params.priority?.trim() || "MEDIUM",
      status: "OPEN",
    },
    select: { id: true },
  });
  revalidateModule("tickets", ["/dashboard"]);
  return { ok: true, data: ticket };
}

/** Same create path as POST /api/profile-change-requests. */
export async function submitProfileChange(params: {
  companyId: string;
  employeeId: string;
  role: string;
  proposed: ProfileChangeFields;
  note?: string | null;
}): Promise<EssOk<{ id: string }> | EssFail> {
  if (!canSubmitProfileChangeRequest(params.role)) {
    return fail(
      "Super Admin updates profile directly — no request needed",
      403,
      "FORBIDDEN"
    );
  }
  const pending = await db.profileChangeRequest.findFirst({
    where: { employeeId: params.employeeId, status: "PENDING" },
    select: { id: true },
  });
  if (pending) {
    const waitFor = profileRequestNeedsSuperAdmin(params.role)
      ? "Super Admin"
      : "HR";
    return fail(
      `You already have a pending profile change request. Wait for ${waitFor} review.`,
      409,
      "CONFLICT"
    );
  }
  const current = await snapshotEmployeeProfile(params.employeeId);
  const proposed = normalizeProposed({
    ...current,
    ...params.proposed,
    emergency: params.proposed.emergency
      ? { ...(current.emergency || {}), ...params.proposed.emergency }
      : current.emergency,
  });
  if (!hasMeaningfulChange(proposed, current)) {
    return fail("Change at least one field before submitting");
  }
  const created = await db.profileChangeRequest.create({
    data: {
      companyId: params.companyId,
      employeeId: params.employeeId,
      proposedJson: JSON.stringify(proposed),
      currentJson: JSON.stringify(current),
      note: params.note?.trim() || null,
      status: "PENDING",
    },
    select: { id: true },
  });
  revalidateModule("settings", [
    "/dashboard",
    "/dashboard/settings",
    "/dashboard/settings/profile-requests",
  ]);
  revalidateModule("employees", ["/dashboard/employees"]);
  return { ok: true, data: created };
}

/** Same create path as POST /api/payslip-requests. */
export async function submitPayslipRequest(params: {
  companyId: string;
  employeeId: string;
  monthCount: number;
  reasonType: string;
  reasonText: string;
}): Promise<EssOk<{ id: string }> | EssFail> {
  const monthCount = Math.floor(Number(params.monthCount));
  if (!Number.isFinite(monthCount) || monthCount < 1 || monthCount > 3) {
    return fail("Request 1, 2, or 3 months of official slips");
  }
  const reasonType = params.reasonType.trim().toUpperCase();
  const allowed = new Set([
    "BANK_LOAN",
    "VISA_EMBASSY",
    "TAX",
    "EMPLOYER_VERIFY",
    "OTHER",
  ]);
  if (!allowed.has(reasonType)) {
    return fail("Pick a valid payslip reason");
  }
  const reasonText = params.reasonText.trim();
  if (reasonText.length < 15) {
    return fail("Explain why you need official slips in at least 15 characters");
  }
  const pending = await db.payslipRequest.findFirst({
    where: { employeeId: params.employeeId, status: "PENDING" },
    select: { id: true },
  });
  if (pending) {
    return fail(
      "You already have a pending payslip request. Wait for HR review.",
      409,
      "CONFLICT"
    );
  }
  const created = await db.payslipRequest.create({
    data: {
      companyId: params.companyId,
      employeeId: params.employeeId,
      monthCount,
      reasonType,
      reasonText,
      status: "PENDING",
    },
    select: { id: true },
  });
  revalidateModule("payroll", [
    "/dashboard",
    "/dashboard/my-payslips",
    "/dashboard/payroll/payslip-requests",
  ]);
  return { ok: true, data: created };
}

/** Same create path as POST /api/training/enroll (self). */
export async function enrollInTraining(params: {
  companyId: string;
  employeeId: string;
  courseId: string;
}): Promise<EssOk<{ id: string; title: string }> | EssFail> {
  const course = await db.trainingCourse.findFirst({
    where: { id: params.courseId, companyId: params.companyId },
    include: { _count: { select: { enrollments: true } } },
  });
  if (!course) {
    return fail("Course not found in your company", 404, "NOT_FOUND");
  }
  if (
    course.maxCapacity != null &&
    course._count.enrollments >= course.maxCapacity
  ) {
    return fail("Course is at full capacity", 422, "VALIDATION");
  }
  const existing = await db.employeeTraining.findFirst({
    where: { courseId: params.courseId, employeeId: params.employeeId },
    select: { id: true },
  });
  if (existing) {
    return fail("Already enrolled", 409, "CONFLICT");
  }
  const enrollment = await db.employeeTraining.create({
    data: {
      courseId: params.courseId,
      employeeId: params.employeeId,
      status: "ENROLLED",
    },
    select: { id: true },
  });
  revalidateModule("training", ["/dashboard/training"]);
  return { ok: true, data: { id: enrollment.id, title: course.title } };
}

/** Same create path as POST /api/performance/request. */
export async function requestPerformanceReview(params: {
  companyId: string;
  employeeId: string;
}): Promise<EssOk<{ id: string }> | EssFail> {
  const me = await db.employee.findFirst({
    where: { id: params.employeeId },
    select: { firstName: true, lastName: true, empCode: true },
  });
  if (!me) {
    return fail("No employee profile linked to your account", 400, "VALIDATION");
  }
  const name = `${me.firstName} ${me.lastName} (${me.empCode})`;
  const alert = await db.alert.create({
    data: {
      companyId: params.companyId,
      type: "PERFORMANCE_REQUEST",
      title: `Performance review requested — ${name}`,
      message: `${name} requested that HR share or schedule their performance review.`,
      targetRole: "HR_MANAGER",
      scheduledAt: new Date(),
      isSent: false,
    },
  });
  revalidateModule("alerts");
  revalidateModule("performance");
  return { ok: true, data: { id: alert.id } };
}
