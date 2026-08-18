import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertEmployeeInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { hrLetterCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, hrLetterCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { employeeId, type, subject, content, expiryDate } = parsed.data;

    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not found in your company", 403, "FORBIDDEN");
    }

    const letter = await db.hRLetter.create({
      data: {
        employeeId,
        companyId: tenant.companyId,
        type,
        subject,
        content,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        issuedById: tenant.userId,
      },
    });

    return Response.json({ success: true, letter });
  } catch (err) {
    return serverError("hr-letters", err, "Failed");
  }
}
