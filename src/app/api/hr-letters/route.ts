import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { persistHrLetter } from "@/lib/hr-letter-actions";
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

    const saved = await persistHrLetter({
      companyId: tenant.companyId,
      userId: tenant.userId,
      employeeId,
      type,
      subject,
      content,
      expiryDate,
    });
    if (!saved.ok) {
      return apiError(saved.message, 403, "FORBIDDEN");
    }

    return Response.json({ success: true, letter: saved.letter });
  } catch (err) {
    return serverError("hr-letters", err, "Failed");
  }
}
