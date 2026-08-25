import { z } from "zod";
import { db } from "@/lib/db";
import {
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { HR_ROLES, PAYROLL_ROLES } from "@/lib/rbac";
import { viaEmployee } from "@/lib/tenant";
import { serverError } from "@/lib/validate";
import { logPayrollAudit } from "@/lib/payroll-engine/audit";

const REVIEW_ROLES = [...new Set([...HR_ROLES, ...PAYROLL_ROLES])];

const patchSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().max(500).optional(),
  otMinutes: z.coerce.number().int().min(0).optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, REVIEW_ROLES);
  if (roleErr) return roleErr;

  try {
    const body = patchSchema.parse(await req.json());
    const existing = await db.overtimeRecord.findFirst({
      where: { id, companyId: tenant.companyId ?? undefined },
    });
    if (!existing) return apiError("Not found", 404);

    const otMinutes = body.otMinutes ?? existing.otMinutes;
    const otAmount = (otMinutes / 60) * existing.otRate;

    const updated = await db.overtimeRecord.update({
      where: { id },
      data: {
        status: body.status,
        reviewNote: body.reviewNote ?? null,
        reviewerUserId: tenant.userId,
        reviewedAt: new Date(),
        otMinutes,
        otAmount,
      },
    });

    await logPayrollAudit({
      companyId: tenant.companyId!,
      entityType: "OvertimeRecord",
      entityId: id,
      action: body.status,
      oldValue: { status: existing.status, otMinutes: existing.otMinutes },
      newValue: { status: body.status, otMinutes },
      userId: tenant.userId,
      reason: body.reviewNote,
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("payroll");

    return Response.json({ success: true, record: updated });
  } catch (err) {
    return serverError("overtime PATCH", err, "Failed to review overtime");
  }
}
