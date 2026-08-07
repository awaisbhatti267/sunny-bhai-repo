import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { separationPatchSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    const parsed = await parseBody(req, separationPatchSchema);
    if (!parsed.ok) return parsed.error;
    const body = parsed.data;

    const existing = await db.exitRecord.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return apiError("Exit record not found", 404, "NOT_FOUND");

    let clearanceJson: string | undefined = undefined;
    if (body.clearanceJson !== undefined) {
      if (typeof body.clearanceJson === "string") {
        clearanceJson = body.clearanceJson;
      } else {
        clearanceJson = JSON.stringify(body.clearanceJson);
      }
    }

    const record = await db.exitRecord.update({
      where: { id },
      data: {
        clearanceStatus: body.clearanceStatus ?? undefined,
        settlementStatus: body.settlementStatus ?? undefined,
        settlementAmount:
          body.settlementAmount !== undefined
            ? body.settlementAmount != null
              ? Number(body.settlementAmount)
              : null
            : undefined,
        status: body.status ?? undefined,
        reason: body.reason ?? undefined,
        clearanceJson,
      },
    });

    return Response.json({ success: true, record });
  } catch (err) {
    return serverError("separation/[id]", err, "Failed");
  }
}
