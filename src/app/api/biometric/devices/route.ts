import { z } from "zod";
import { db } from "@/lib/db";
import { APPROVER_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { newDeviceAuthKey } from "@/lib/physical-attendance";
import { parseBody, serverError } from "@/lib/validate";

const createSchema = z.object({
  serialNumber: z.string().min(2).max(80),
  name: z.string().min(1).max(120),
  location: z.string().max(120).optional().nullable(),
});

/** List / register biometric devices (HR). */
export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
  if (roleErr) return roleErr;
  if (!tenant.companyId) return apiError("No company", 400);

  try {
    const devices = await db.biometricDevice.findMany({
      where: { companyId: tenant.companyId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        serialNumber: true,
        name: true,
        location: true,
        authKey: true,
        isActive: true,
        lastSeenAt: true,
        createdAt: true,
      },
    });
    return Response.json({ success: true, devices });
  } catch (err) {
    return serverError("biometric-devices", err, "Failed to list devices");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
  if (roleErr) return roleErr;
  if (!tenant.companyId) return apiError("No company", 400);

  try {
    const parsed = await parseBody(req, createSchema);
    if (!parsed.ok) return parsed.error;

    const serialNumber = parsed.data.serialNumber.trim();
    const authKey = newDeviceAuthKey();

    const device = await db.biometricDevice.create({
      data: {
        companyId: tenant.companyId,
        serialNumber,
        name: parsed.data.name.trim(),
        location: parsed.data.location?.trim() || null,
        authKey,
      },
    });

    return Response.json({ success: true, device });
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code: string }).code === "P2002"
    ) {
      return apiError("Device serial already registered", 409, "CONFLICT");
    }
    return serverError("biometric-devices", err, "Failed to register device");
  }
}
