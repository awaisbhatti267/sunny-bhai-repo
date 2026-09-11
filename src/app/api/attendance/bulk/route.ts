import {
  APPROVER_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { attendanceBulkSchema } from "@/lib/validators";
import { markCompanyAttendanceBulk } from "@/lib/attendance-bulk";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, attendanceBulkSchema);
    if (!parsed.ok) return parsed.error;
    const { employeeIds, date, checkIn, checkOut, status, notes } = parsed.data;

    const result = await markCompanyAttendanceBulk({
      companyId: tenant.companyId,
      employeeIds,
      date,
      checkIn,
      checkOut,
      status,
      notes,
    });
    if (!result.ok) {
      return apiError(result.message, 403, "FORBIDDEN");
    }
    return Response.json({
      success: true,
      marked: result.marked,
      skippedLeave: result.skippedLeave,
      skippedNotInTenant: result.skippedNotInTenant,
    });
  } catch (err) {
    return serverError("attendance/bulk", err, "Failed to mark bulk attendance");
  }
}
