import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { db } from "@/lib/db";
import {
  analyzePayslipDocxPlaceholders,
  fetchPayslipDocxBuffer,
  isPayslipDocxFile,
} from "@/lib/payslip-docx";
import { serverError } from "@/lib/validate";
import { z } from "zod";

const inspectSchema = z.object({
  url: z.string().url(),
  name: z.string().trim().max(255).optional().nullable(),
  type: z.string().trim().max(120).optional().nullable(),
});

/**
 * Inspect a .docx for {{placeholders}} vs system fields.
 * Accepts either:
 * - multipart file (preferred — scans bytes directly after upload picker)
 * - JSON { url, name?, type? } for already-stored templates
 */
export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES, "FINANCE"]);
  if (roleErr) return roleErr;

  try {
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return apiError("Word .docx file is required", 400, "VALIDATION");
      }
      if (
        !isPayslipDocxFile({
          name: file.name,
          type: file.type,
        })
      ) {
        return apiError("Only .docx Word templates are supported", 400, "VALIDATION");
      }
      const ab = await file.arrayBuffer();
      const buffer = Buffer.from(ab);
      if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
        return apiError(
          "File is not a valid .docx. Save as Word Document (.docx), not .doc or PDF.",
          400,
          "VALIDATION"
        );
      }
      const analysis = analyzePayslipDocxPlaceholders(buffer);
      return Response.json({
        success: true,
        ...analysis,
        hint:
          analysis.found.length === 0
            ? "Type placeholders exactly like {{employee_name}} in the Word body (double curly braces, snake_case). Headers/footers are scanned too."
            : undefined,
      });
    }

    const body = await req.json().catch(() => null);
    const parsed = inspectSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Valid template url is required", 400, "VALIDATION");
    }

    if (
      !isPayslipDocxFile({
        url: parsed.data.url,
        name: parsed.data.name,
        type: parsed.data.type,
      })
    ) {
      return apiError("Only .docx Word templates are supported", 400, "VALIDATION");
    }

    const owned = await db.payslipTemplate.findFirst({
      where: {
        companyId: tenant.companyId,
        referenceUrl: parsed.data.url,
      },
      select: { id: true },
    });
    const urlHasCompany = parsed.data.url.includes(`/${tenant.companyId}/`);
    if (!owned && !urlHasCompany) {
      return apiError("Template file is not available for this company", 403, "FORBIDDEN");
    }

    const buffer = await fetchPayslipDocxBuffer(parsed.data.url);
    const analysis = analyzePayslipDocxPlaceholders(buffer);
    return Response.json({
      success: true,
      ...analysis,
      hint:
        analysis.found.length === 0
          ? "Type placeholders exactly like {{employee_name}} in the Word body (double curly braces, snake_case). Headers/footers are scanned too."
          : undefined,
    });
  } catch (err) {
    return serverError("payroll/templates/inspect", err, "Failed to inspect Word template");
  }
}
