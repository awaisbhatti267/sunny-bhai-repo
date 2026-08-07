import { db } from "@/lib/db";
import { HR_ROLES, requireRoles, requireTenant } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { hrTemplateCreateSchema } from "@/lib/validators";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const templates = await db.letterTemplate.findMany({
    where: {
      OR: [{ companyId: tenant.companyId }, { isBuiltIn: true }],
    },
    orderBy: { createdAt: "desc" },
  });
  return Response.json(templates);
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, hrTemplateCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { name, type, subject, content, variables } = parsed.data;

    const template = await db.letterTemplate.create({
      data: {
        companyId: tenant.companyId,
        name,
        type: type || "CUSTOM",
        subject: subject || "",
        content,
        variables: variables || null,
      },
    });
    const { revalidateModule } = await import("@/lib/revalidate");
    revalidateModule("hr-letters");
    return Response.json({ success: true, template });
  } catch (err) {
    return serverError("hr-letters/templates", err, "Failed to save template");
  }
}
