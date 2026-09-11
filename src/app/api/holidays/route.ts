import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { companyTenantWhere } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { holidayCreateSchema } from "@/lib/validators";
import { createCompanyHoliday } from "@/lib/org-setup-actions";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const holidays = await db.holiday.findMany({
      where: companyTenantWhere(tenant.companyId),
      orderBy: { date: "asc" },
    });
    return Response.json({ success: true, holidays });
  } catch (err) {
    return serverError("holidays", err, "Failed to list holidays");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, holidayCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { name, date, isRecurring } = parsed.data;

    const result = await createCompanyHoliday({
      companyId: tenant.companyId,
      name,
      date,
      isRecurring: !!isRecurring,
    });
    if (!result.ok) {
      return apiError(
        result.message,
        400,
        result.message.includes("Already") ? "CONFLICT" : "VALIDATION"
      );
    }
    return Response.json({ success: true, holiday: result.holiday });
  } catch (err) {
    return serverError(
      "holidays",
      err,
      "Failed to create holiday (date may already exist)"
    );
  }
}
