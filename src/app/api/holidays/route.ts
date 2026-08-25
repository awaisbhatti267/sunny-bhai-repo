import { db } from "@/lib/db";
import { HR_ROLES, requireRoles, requireTenant } from "@/lib/api-auth";
import { companyTenantWhere } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { holidayCreateSchema } from "@/lib/validators";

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

    const holiday = await db.holiday.create({
      data: {
        companyId: tenant.companyId,
        name,
        date: new Date(date),
        isRecurring: !!isRecurring,
      },
    });
    return Response.json({ success: true, holiday });
  } catch (err) {
    return serverError(
      "holidays",
      err,
      "Failed to create holiday (date may already exist)"
    );
  }
}
