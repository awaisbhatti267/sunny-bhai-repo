import { db } from "@/lib/db";
import {
  APPROVER_ROLES,
  PAYROLL_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { expenseStatusSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { id } = await params;
  try {
    const parsed = await parseBody(req, expenseStatusSchema);
    if (!parsed.ok) return parsed.error;
    const { status } = parsed.data;

    // Preserve prior behavior: only APPROVED / REJECTED / PAID
    if (!["APPROVED", "REJECTED", "PAID"].includes(status)) {
      return apiError("Invalid status", 400, "VALIDATION");
    }

    const existing = await db.expenseClaim.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return apiError("Claim not found", 404, "NOT_FOUND");

    if (status === "PAID") {
      const roleErr = await requireRoles(tenant, [...PAYROLL_ROLES]);
      if (roleErr) return roleErr;
    } else {
      const roleErr = await requireRoles(tenant, [...APPROVER_ROLES, "FINANCE"]);
      if (roleErr) return roleErr;
    }

    const claim = await db.expenseClaim.update({
      where: { id },
      data: {
        status,
        approvedById: tenant.userId,
        approvedAt: new Date(),
        paidAt: status === "PAID" ? new Date() : undefined,
      },
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("expense");
    return Response.json({ success: true, claim });
  } catch (err) {
    return serverError("expense/[id]", err, "Failed");
  }
}
