import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import {
  DOCX_TEMPLATE_CONTENT_MARKER,
  parsePayslipTemplateVariables,
  serializePayslipTemplateVariables,
} from "@/lib/payslip-templates";
import { isPayslipDocxFile } from "@/lib/payslip-docx";
import { isPayslipPdfFile } from "@/lib/payslip-pdf";
import { parseBody, serverError } from "@/lib/validate";
import { z } from "zod";

const pdfMetaSchema = z.object({
  url: z.string().url(),
  name: z.string().trim().max(255).optional(),
  type: z.string().trim().max(120).optional(),
});

const templateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  content: z.string().trim().max(30000).optional().nullable(),
  fieldMappings: z.string().max(30000).optional().nullable(),
  referenceUrl: z.string().url().optional().nullable(),
  referenceName: z.string().trim().max(255).optional().nullable(),
  referenceType: z.string().trim().max(120).optional().nullable(),
  pdf: pdfMetaSchema.optional().nullable(),
  isActive: z.boolean().optional(),
});

function resolveContent(data: z.infer<typeof templateSchema>, existingContent?: string) {
  const hasDocx =
    data.referenceUrl &&
    isPayslipDocxFile({
      url: data.referenceUrl,
      name: data.referenceName,
      type: data.referenceType,
    });
  if (hasDocx) {
    return data.content?.trim() || DOCX_TEMPLATE_CONTENT_MARKER;
  }
  const content = (data.content ?? existingContent ?? "").trim();
  return content || DOCX_TEMPLATE_CONTENT_MARKER;
}

function resolveVariables(
  data: Pick<z.infer<typeof templateSchema>, "pdf">,
  existingVariables?: string | null
): string | null {
  if (data.pdf === null) {
    const rest = parsePayslipTemplateVariables(existingVariables);
    delete rest.pdf;
    return serializePayslipTemplateVariables(rest);
  }
  if (data.pdf?.url) {
    if (
      !isPayslipPdfFile({
        url: data.pdf.url,
        name: data.pdf.name,
        type: data.pdf.type,
      })
    ) {
      return existingVariables ?? null;
    }
    const rest = parsePayslipTemplateVariables(existingVariables);
    return serializePayslipTemplateVariables({
      ...rest,
      pdf: {
        url: data.pdf.url,
        name: data.pdf.name || "payslip.pdf",
        type: data.pdf.type || "application/pdf",
      },
    });
  }
  return existingVariables ?? null;
}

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
  const roleErr = await requireRoles(tenant, [...HR_ROLES, "FINANCE"]);
  if (roleErr) return roleErr;
  const parsed = await parseBody(req, templateSchema);
  if (!parsed.ok) return parsed.error;

  const hasDocx =
    !!parsed.data.referenceUrl &&
    isPayslipDocxFile({
      url: parsed.data.referenceUrl,
      name: parsed.data.referenceName,
      type: parsed.data.referenceType,
    });
  const hasPdf = !!parsed.data.pdf?.url;
  if (!hasDocx && !hasPdf && !(parsed.data.content || "").trim()) {
    return apiError(
      "Upload a .docx Word template and/or a fillable PDF template",
      400,
      "VALIDATION"
    );
  }

  try {
    const isActive = parsed.data.isActive ?? true;
    if (isActive) {
      await db.payslipTemplate.updateMany({
        where: { companyId: tenant.companyId },
        data: { isActive: false },
      });
    }
    const content = resolveContent(parsed.data);
    const variables = resolveVariables(parsed.data, null);
    const template = await db.payslipTemplate.create({
      data: {
        name: parsed.data.name,
        content,
        fieldMappings: null,
        variables,
        referenceUrl: parsed.data.referenceUrl ?? null,
        referenceName: parsed.data.referenceName ?? null,
        referenceType: parsed.data.referenceType ?? null,
        companyId: tenant.companyId,
        isActive,
      },
    });
    return Response.json({ success: true, template });
  } catch (err) {
    return serverError("payroll/templates", err, "Failed to save payslip template");
  }
}

export async function PATCH(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES, "FINANCE"]);
  if (roleErr) return roleErr;
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return apiError("Template id is required", 400, "VALIDATION");
  const parsed = templateSchema.partial().safeParse(body);
  if (!parsed.success) return apiError("Invalid template data", 400, "VALIDATION");
  try {
    const existing = await db.payslipTemplate.findFirst({
      where: { id, companyId: tenant.companyId },
    });
    if (!existing) return apiError("Template not found", 404, "NOT_FOUND");

    const nextRefUrl =
      parsed.data.referenceUrl !== undefined ? parsed.data.referenceUrl : existing.referenceUrl;
    const nextRefName =
      parsed.data.referenceName !== undefined ? parsed.data.referenceName : existing.referenceName;
    const nextRefType =
      parsed.data.referenceType !== undefined ? parsed.data.referenceType : existing.referenceType;
    const hasDocx = isPayslipDocxFile({
      url: nextRefUrl,
      name: nextRefName,
      type: nextRefType,
    });
    const nextVars = resolveVariables({ pdf: parsed.data.pdf }, existing.variables);
    const hasPdf = !!parsePayslipTemplateVariables(nextVars).pdf?.url;

    if (!hasDocx && !hasPdf && !(parsed.data.content ?? existing.content).trim()) {
      return apiError(
        "Upload a .docx Word template and/or a fillable PDF template",
        400,
        "VALIDATION"
      );
    }

    const isActive = parsed.data.isActive ?? existing.isActive;
    if (isActive) {
      await db.payslipTemplate.updateMany({
        where: { companyId: tenant.companyId, id: { not: id } },
        data: { isActive: false },
      });
    }
    const content = resolveContent(
      {
        name: parsed.data.name ?? existing.name,
        content: parsed.data.content,
        referenceUrl: nextRefUrl,
        referenceName: nextRefName,
        referenceType: nextRefType,
      },
      existing.content
    );
    const template = await db.payslipTemplate.update({
      where: { id },
      data: {
        name: parsed.data.name ?? existing.name,
        content,
        fieldMappings: null,
        variables: nextVars,
        referenceUrl: nextRefUrl,
        referenceName: nextRefName,
        referenceType: nextRefType,
        isActive,
      },
    });
    return Response.json({ success: true, template });
  } catch (err) {
    return serverError("payroll/templates", err, "Failed to update payslip template");
  }
}

export async function DELETE(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES, "FINANCE"]);
  if (roleErr) return roleErr;
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  const result = await db.payslipTemplate.deleteMany({
    where: { id, companyId: tenant.companyId },
  });
  if (!result.count) return apiError("Template not found", 404, "NOT_FOUND");
  return Response.json({ success: true });
}
