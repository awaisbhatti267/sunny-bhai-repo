import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { settingsCompanySchema } from "@/lib/validators";

export async function PATCH(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, settingsCompanySchema);
    if (!parsed.ok) return parsed.error;
    const {
      companyId,
      name,
      email,
      currency,
      workingHours,
      timezone,
      industry,
      city,
      logo,
    } = parsed.data;

    // Company-scoped only — SUPER_ADMIN is company admin, not cross-tenant
    if (companyId !== tenant.companyId) {
      return apiError("Not allowed to update this company", 403, "FORBIDDEN");
    }

    const company = await db.company.update({
      where: { id: companyId },
      data: {
        name: name || undefined,
        email: email || undefined,
        currency: currency || undefined,
        workingHours: workingHours ? Number(workingHours) : undefined,
        timezone: timezone || undefined,
        industry: industry || undefined,
        city: city || undefined,
        logo: logo !== undefined ? logo || null : undefined,
      },
    });
    return Response.json({ success: true, company });
  } catch (err) {
    return serverError("settings", err, "Failed to save settings");
  }
}
