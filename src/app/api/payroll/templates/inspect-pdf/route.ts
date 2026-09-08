import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import {
  analyzePayslipPdfFormFields,
  fetchPayslipPdfBuffer,
  isPayslipPdfFile,
} from "@/lib/payslip-pdf";
import { serverError } from "@/lib/validate";
import { z } from "zod";

const inspectSchema = z.object({
  url: z.string().url(),
  name: z.string().trim().max(255).optional().nullable(),
  type: z.string().trim().max(120).optional().nullable(),
});

/** Inspect fillable PDF AcroForm field names vs system payslip keys. */
export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES, "FINANCE"]);
  if (roleErr) return roleErr;

  try {
    const body = await req.json().catch(() => null);
    const parsed = inspectSchema.safeParse(body);
    if (!parsed.success) return apiError("Valid PDF url is required", 400, "VALIDATION");

    if (
      !isPayslipPdfFile({
        url: parsed.data.url,
        name: parsed.data.name,
        type: parsed.data.type,
      })
    ) {
      return apiError("Only .pdf fillable templates are supported here", 400, "VALIDATION");
    }

    const urlHasCompany = parsed.data.url.includes(`/${tenant.companyId}/`);
    if (!urlHasCompany) {
      return apiError("Template file is not available for this company", 403, "FORBIDDEN");
    }

    const buffer = await fetchPayslipPdfBuffer(parsed.data.url);
    const analysis = await analyzePayslipPdfFormFields(buffer);
    return Response.json({ success: true, ...analysis });
  } catch (err) {
    return serverError(
      "payroll/templates/inspect-pdf",
      err,
      "Failed to inspect PDF form fields"
    );
  }
}
