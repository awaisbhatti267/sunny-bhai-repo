import { db } from "@/lib/db";
import {
  PAYROLL_ROLES,
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { payrollStatusSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...PAYROLL_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    const parsed = await parseBody(req, payrollStatusSchema);
    if (!parsed.ok) return parsed.error;

    const existing = await db.payrollRecord.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return apiError("Payroll record not found", 404, "NOT_FOUND");
    if (existing.status !== "PROCESSED") {
      return apiError(
        "Only PROCESSED records can be marked PAID",
        422,
        "VALIDATION"
      );
    }

    const record = await db.payrollRecord.update({
      where: { id },
      data: { status: "PAID", paidAt: new Date() },
    });

    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("payroll", [`/dashboard/payroll/${id}`]);
    return Response.json({ success: true, record });
  } catch (err) {
    return serverError("payroll/[id]", err, "Failed to update payroll");
  }
}
