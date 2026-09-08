import { z } from "zod";
import { requireTenant, apiError } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { heartbeatPresence } from "@/lib/attendance-presence";
import { parseBody, serverError } from "@/lib/validate";

const schema = z.object({
  idleMs: z.number().int().min(0).max(24 * 60 * 60 * 1000).optional().nullable(),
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

    const result = await heartbeatPresence({
      companyId: tenant.companyId,
      employeeId: employee.id,
      idleMs: parsed.data.idleMs ?? null,
    });

    if (!result.ok) {
      // Not checked in — soft success so dashboard keepalive is quiet
      return Response.json({
        success: true,
        paused: false,
        openSegmentId: null,
        sessionSeconds: 0,
        activeSeconds: 0,
        spanSeconds: null,
        tracking: false,
        pausedState: false,
        checkedIn: false,
      });
    }

    return Response.json({
      success: true,
      paused: result.paused,
      openSegmentId: result.openSegmentId,
      sessionSeconds: result.sessionSeconds,
      activeSeconds: result.activeSeconds,
      spanSeconds: result.spanSeconds,
      tracking: result.tracking,
      pausedState: result.paused,
      checkedIn: true,
    });
  } catch (err) {
    return serverError("attendance-presence-heartbeat", err, "Heartbeat failed");
  }
}
