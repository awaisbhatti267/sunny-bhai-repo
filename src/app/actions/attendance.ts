"use server";

import { db } from "@/lib/db";
import { APPROVER_ROLES } from "@/lib/rbac";
import {
  requireActionRoles,
  requireActionTenant,
  type ActionResult,
} from "@/lib/action-auth";
import { revalidateModule } from "@/lib/revalidate";
import {
  assertEmployeeInTenant,
  employeeTenantWhere,
  getCompanyForTenant,
} from "@/lib/tenant";
import {
  calcOvertime,
  hasApprovedLeaveOnDate,
} from "@/lib/hr-rules";
import {
  getCompanyLatePolicy,
  isLateCheckIn,
  syncTodayAttendanceLateStatuses,
} from "@/lib/attendance-late";

function combineDateTime(dateInput: string | Date, time?: string | null): Date | null {
  if (!time) return null;
  if (time.includes("T") || time.length > 10) return new Date(time);
  const d = new Date(dateInput);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const t = time.length === 5 ? `${time}:00` : time;
  return new Date(`${y}-${m}-${day}T${t}`);
}

async function assertSelfOrApprover(
  tenant: { userId: string; companyId: string; role: string },
  employeeId: string
): Promise<string | null> {
  if (APPROVER_ROLES.includes(tenant.role as (typeof APPROVER_ROLES)[number])) {
    return null;
  }
  const me = await db.employee.findFirst({
    where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
    select: { id: true },
  });
  if (me?.id === employeeId) return null;
  return "You can only mark attendance for your own record";
}

export async function markAttendanceAction(input: {
  employeeId: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
  status?: string;
  notes?: string;
}): Promise<ActionResult> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  try {
    if (!(await assertEmployeeInTenant(input.employeeId, tenant.companyId))) {
      return { ok: false, error: "Employee not found in your company" };
    }
    const selfErr = await assertSelfOrApprover(tenant, input.employeeId);
    if (selfErr) return { ok: false, error: selfErr };

    const day = new Date(input.date);
    day.setHours(0, 0, 0, 0);

    if (await hasApprovedLeaveOnDate(input.employeeId, day)) {
      return {
        ok: false,
        error: "Cannot mark attendance: employee has approved leave on this date",
        
      };
    }

    const company = await getCompanyForTenant(tenant.companyId);
    const workingHours = company?.workingHours ?? 8;
    const latePolicy = await getCompanyLatePolicy(tenant.companyId);
    const checkInDate = input.checkIn
      ? combineDateTime(day, input.checkIn)
      : null;
    const checkOutDate = input.checkOut
      ? combineDateTime(day, input.checkOut)
      : null;

    let workHours: number | null = null;
    let overtime: number | null = null;
    let finalStatus = input.status || "PRESENT";

    if (checkInDate && checkOutDate) {
      workHours =
        (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60);
      overtime = calcOvertime(workHours, workingHours);
    }
    if (
      checkInDate &&
      isLateCheckIn(checkInDate, latePolicy) &&
      finalStatus === "PRESENT"
    ) {
      finalStatus = "LATE";
    }

    await db.attendance.upsert({
      where: {
        employeeId_date: { employeeId: input.employeeId, date: day },
      },
      create: {
        employeeId: input.employeeId,
        date: day,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        workHours,
        overtime,
        status: finalStatus,
        notes: input.notes || null,
      },
      update: {
        checkIn: checkInDate,
        checkOut: checkOutDate,
        workHours,
        overtime,
        status: finalStatus,
        notes: input.notes || null,
      },
    });

    await syncTodayAttendanceLateStatuses(tenant.companyId);
    revalidateModule("attendance");
    return { ok: true };
  } catch {
    return { ok: false, error: "Failed to mark attendance" };
  }
}

export async function markAttendanceBulkAction(input: {
  employeeIds: string[];
  date: string;
  checkIn?: string;
  checkOut?: string;
  status?: string;
  notes?: string;
}): Promise<ActionResult<{ marked: number; skippedLeave: number }>> {
  const { tenant, error } = await requireActionTenant();
  if (error || !tenant) return { ok: false, error: error || "Unauthorized" };

  const roleErr = requireActionRoles(tenant, APPROVER_ROLES);
  if (roleErr) return { ok: false, error: roleErr };

  try {
    const day = new Date(input.date);
    day.setHours(0, 0, 0, 0);
    const dayEnd = new Date(day);
    dayEnd.setHours(23, 59, 59, 999);

    const inTenant = await db.employee.findMany({
      where: {
        id: { in: input.employeeIds },
        ...employeeTenantWhere(tenant.companyId),
      },
      select: { id: true },
    });
    const allowedIds = inTenant.map((e) => e.id);
    if (allowedIds.length === 0) {
      return { ok: false, error: "No valid employees in your company" };
    }

    const onLeave = await db.leaveRequest.findMany({
      where: {
        employeeId: { in: allowedIds },
        status: "APPROVED",
        fromDate: { lte: dayEnd },
        toDate: { gte: day },
      },
      select: { employeeId: true },
    });
    const leaveSet = new Set(onLeave.map((l) => l.employeeId));
    const markIds = allowedIds.filter((id) => !leaveSet.has(id));

    const company = await getCompanyForTenant(tenant.companyId);
    const workingHours = company?.workingHours ?? 8;
    const latePolicy = await getCompanyLatePolicy(tenant.companyId);
    const checkInDate = combineDateTime(day, input.checkIn);
    const checkOutDate = combineDateTime(day, input.checkOut);

    let workHours: number | null = null;
    let overtime: number | null = null;
    let finalStatus = input.status || "PRESENT";
    if (checkInDate && checkOutDate) {
      workHours =
        (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60);
      overtime = calcOvertime(workHours, workingHours);
    }
    if (
      checkInDate &&
      isLateCheckIn(checkInDate, latePolicy) &&
      finalStatus === "PRESENT"
    ) {
      finalStatus = "LATE";
    }

    if (markIds.length > 0) {
      await db.$transaction([
        db.attendance.deleteMany({
          where: { employeeId: { in: markIds }, date: day },
        }),
        db.attendance.createMany({
          data: markIds.map((employeeId) => ({
            employeeId,
            date: day,
            checkIn: checkInDate,
            checkOut: checkOutDate,
            workHours,
            overtime,
            status: finalStatus,
            notes: input.notes || null,
          })),
        }),
      ]);
    }

    await syncTodayAttendanceLateStatuses(tenant.companyId);
    revalidateModule("attendance");
    return {
      ok: true,
      data: { marked: markIds.length, skippedLeave: leaveSet.size },
    };
  } catch {
    return { ok: false, error: "Failed to mark bulk attendance" };
  }
}
