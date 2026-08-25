import { z } from "zod";
import { db } from "@/lib/db";
import { APPROVER_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { ingestBiometricPunch } from "@/lib/physical-attendance";
import { parseBody, serverError } from "@/lib/validate";

const schema = z.object({
  biometricPin: z.string().min(1).max(40),
  punchedAt: z.string().optional(),
  punchType: z.enum(["IN", "OUT", "UNKNOWN"]).optional(),
  deviceId: z.string().optional().nullable(),
});

/**
 * HR test punch until real device arrives.
 * Creates PhysicalAttendance the same way ADMS would.
 */
export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
  if (roleErr) return roleErr;
  if (!tenant.companyId) return apiError("No company", 400);

  try {
    const parsed = await parseBody(req, schema);
    if (!parsed.ok) return parsed.error;

    let deviceId = parsed.data.deviceId ?? null;
    if (deviceId) {
      const d = await db.biometricDevice.findFirst({
        where: { id: deviceId, companyId: tenant.companyId },
      });
      if (!d) return apiError("Device not found", 404);
    } else {
      const first = await db.biometricDevice.findFirst({
        where: { companyId: tenant.companyId, isActive: true },
        orderBy: { createdAt: "asc" },
      });
      deviceId = first?.id ?? null;
    }

    const punchedAt = parsed.data.punchedAt
      ? new Date(parsed.data.punchedAt)
      : new Date();
    if (Number.isNaN(punchedAt.getTime())) {
      return apiError("Invalid punchedAt", 400);
    }

    const result = await ingestBiometricPunch({
      companyId: tenant.companyId,
      deviceId,
      biometricPin: parsed.data.biometricPin,
      punchedAt,
      punchType: parsed.data.punchType ?? "UNKNOWN",
      verifyMode: "SIMULATE",
      source: "SIMULATE",
      rawLine: "SIMULATE",
    });

    if (!result.matched) {
      return Response.json(
        {
          success: false,
          matched: false,
          error:
            "No employee matched this PIN. Set Employee biometric PIN = device User ID, or use empCode.",
          punch: result.punch,
        },
        { status: 422 }
      );
    }

    return Response.json({
      success: true,
      matched: true,
      employee: result.employee,
      physical: result.physical,
      punch: result.punch,
    });
  } catch (err) {
    return serverError("biometric-simulate", err, "Simulate punch failed");
  }
}
