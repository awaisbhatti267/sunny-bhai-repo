import { z } from "zod";
import { requireTenant, apiError } from "@/lib/api-auth";
import { db } from "@/lib/db";
import {
  getTodayPresenceSummary,
  pausePresence,
  type PresenceEndReason,
} from "@/lib/attendance-presence";
import { parseBody, serverError } from "@/lib/validate";

const schema = z.object({
  reason: z
    .enum(["SLEEP_OR_OFFLINE", "TAB_CLOSE", "IDLE", "MANUAL_PAUSE"])
    .default("TAB_CLOSE"),
});

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, schema);
    if (!parsed.ok) return parsed.error;

    const employee = await db.employee.findFirst({
      where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
      select: { id: true },
    });
    if (!employee) {
      return apiError("Employee profile required", 403, "FORBIDDEN");
    }

    await pausePresence({
      companyId: tenant.companyId,
      employeeId: employee.id,
      reason: parsed.data.reason as PresenceEndReason,
    });

    const summary = await getTodayPresenceSummary(
      tenant.companyId,
      employee.id
    );

    return Response.json({
      success: true,
      activeSeconds: summary.activeSeconds,
      tracking: summary.tracking,
      paused: summary.paused,
    });
  } catch (err) {
    return serverError("attendance-presence-pause", err, "Pause failed");
  }
}
