import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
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

/** Inspect an uploaded .docx for {{placeholders}} vs system fields. */
export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES, "FINANCE"]);
  if (roleErr) return roleErr;

  try {
    const body = await req.json().catch(() => null);
    const parsed = inspectSchema.safeParse(body);
    if (!parsed.success) return apiError("Valid template url is required", 400, "VALIDATION");

    if (
      !isPayslipDocxFile({
        url: parsed.data.url,
        name: parsed.data.name,
        type: parsed.data.type,
      })
    ) {
      return apiError("Only .docx Word templates are supported", 400, "VALIDATION");
    }

    // Ensure URL belongs to this company's stored template or freshly uploaded path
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
    return Response.json({ success: true, ...analysis });
  } catch (err) {
    return serverError("payroll/templates/inspect", err, "Failed to inspect Word template");
  }
}
