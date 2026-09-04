import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { z } from "zod";

const templateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(30000),
  fieldMappings: z.string().max(30000).optional().nullable(),
  referenceUrl: z.string().url().optional().nullable(),
  referenceName: z.string().trim().max(255).optional().nullable(),
  referenceType: z.string().trim().max(120).optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const templates = await db.payslipTemplate.findMany({
    where: { companyId: tenant.companyId },
    orderBy: { updatedAt: "desc" },
  });
  return Response.json(templates);
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;
  const parsed = await parseBody(req, templateSchema);
  if (!parsed.ok) return parsed.error;
  try {
    const isActive = parsed.data.isActive ?? true;
    if (isActive) {
      await db.payslipTemplate.updateMany({ where: { companyId: tenant.companyId }, data: { isActive: false } });
    }
    const template = await db.payslipTemplate.create({ data: { ...parsed.data, companyId: tenant.companyId, isActive } });
    return Response.json({ success: true, template });
  } catch (err) {
    return serverError("payroll/templates", err, "Failed to save payslip template");
  }
}

export async function PATCH(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return apiError("Template id is required", 400, "VALIDATION");
  const parsed = templateSchema.partial().safeParse(body);
  if (!parsed.success) return apiError("Invalid template data", 400, "VALIDATION");
  try {
    const existing = await db.payslipTemplate.findFirst({ where: { id, companyId: tenant.companyId } });
    if (!existing) return apiError("Template not found", 404, "NOT_FOUND");
    const isActive = parsed.data.isActive ?? existing.isActive;
    if (isActive) {
      await db.payslipTemplate.updateMany({ where: { companyId: tenant.companyId, id: { not: id } }, data: { isActive: false } });
    }
    const template = await db.payslipTemplate.update({ where: { id }, data: { ...parsed.data, isActive } });
    return Response.json({ success: true, template });
  } catch (err) {
    return serverError("payroll/templates", err, "Failed to update payslip template");
  }
}

export async function DELETE(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  const result = await db.payslipTemplate.deleteMany({ where: { id, companyId: tenant.companyId } });
  if (!result.count) return apiError("Template not found", 404, "NOT_FOUND");
  return Response.json({ success: true });
}
