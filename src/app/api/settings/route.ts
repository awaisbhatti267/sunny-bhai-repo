import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { revalidateCompanyBranding } from "@/lib/company-cache";
import { revalidateModule } from "@/lib/revalidate";
import { parseBody, serverError } from "@/lib/validate";
import { settingsCompanySchema } from "@/lib/validators";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const company = await db.company.findUnique({
      where: { id: tenant.companyId! },
      select: {
        id: true,
        name: true,
        email: true,
        currency: true,
        workingHours: true,
        timezone: true,
        industry: true,
        city: true,
        logo: true,
        primaryColor: true,
        secondaryColor: true,
        letterheadHeaderUrl: true,
        letterheadFooterUrl: true,
        useCustomLetterhead: true,
      },
    });
    return Response.json({ success: true, company });
  } catch (err) {
    return serverError("settings/GET", err, "Failed to load settings");
  }
}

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
      primaryColor,
      secondaryColor,
      letterheadHeaderUrl,
      letterheadFooterUrl,
      useCustomLetterhead,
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
        primaryColor: primaryColor
          ? primaryColor.trim().toUpperCase()
          : undefined,
        secondaryColor: secondaryColor
          ? secondaryColor.trim().toUpperCase()
          : undefined,
        letterheadHeaderUrl:
          letterheadHeaderUrl !== undefined
            ? letterheadHeaderUrl || null
            : undefined,
        letterheadFooterUrl:
          letterheadFooterUrl !== undefined
            ? letterheadFooterUrl || null
            : undefined,
        useCustomLetterhead:
          useCustomLetterhead !== undefined ? useCustomLetterhead : undefined,
      },
    });
    revalidateCompanyBranding(companyId);
    revalidateModule("settings", [
      "/dashboard",
      "/dashboard/settings",
      "/dashboard/settings/letters",
      "/dashboard/hr-letters",
    ]);
    return Response.json({ success: true, company });
  } catch (err) {
    return serverError("settings", err, "Failed to save settings");
  }
}
