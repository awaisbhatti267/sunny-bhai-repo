import { requireTenant, apiError } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { getTodayPresenceSummary } from "@/lib/attendance-presence";
import { serverError } from "@/lib/validate";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const employee = await db.employee.findFirst({
      where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
      select: { id: true },
    });
    if (!employee) {
      return apiError("Employee profile required", 403, "FORBIDDEN");
    }

    const summary = await getTodayPresenceSummary(
      tenant.companyId,
      employee.id
    );

    return Response.json({
      success: true,
      employeeId: employee.id,
      checkedIn: summary.checkedIn,
      tracking: summary.tracking,
      paused: summary.paused,
      pauseReason: summary.pauseReason,
      sessionSeconds: summary.sessionSeconds,
      activeSeconds: summary.activeSeconds,
      spanSeconds: summary.spanSeconds,
      openSegmentId: summary.openSegmentId,
      lastHeartbeatAt: summary.lastHeartbeatAt,
      segments: summary.segments,
      attendance: summary.attendance
        ? {
            id: summary.attendance.id,
            date: summary.attendance.date,
            checkIn: summary.attendance.checkIn,
            checkOut: summary.attendance.checkOut,
            status: summary.attendance.status,
            workHours: summary.attendance.workHours,
            activeHours: summary.attendance.activeHours,
            spanHours: summary.attendance.spanHours,
          }
        : null,
    });
  } catch (err) {
    return serverError("attendance-presence-today", err, "Failed to load presence");
  }
}
