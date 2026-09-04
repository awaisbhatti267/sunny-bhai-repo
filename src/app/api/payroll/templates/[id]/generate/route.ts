import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db } from "@/lib/db";
import { apiError, HR_ROLES, requireSelfOrRoles, requireTenant } from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { payslipMergeVars, type PayslipPdfFieldMapping } from "@/lib/payslip-templates";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const { id } = await params;
  const recordId = new URL(_req.url).searchParams.get("recordId");
  if (!recordId) return apiError("Payroll record is required", 400, "VALIDATION");
  const [template, record] = await Promise.all([
    db.payslipTemplate.findFirst({ where: { id, companyId: tenant.companyId, isActive: true } }),
    db.payrollRecord.findFirst({ where: { id: recordId, ...viaEmployee(tenant.companyId), status: { in: ["PROCESSED", "PAID"] } }, include: { employee: { include: { department: true, position: true } }, company: true } }),
  ]);
  if (!template || !record?.company) return apiError("Template or payroll record not found", 404, "NOT_FOUND");
  const accessError = await requireSelfOrRoles(tenant, record.employeeId, [...HR_ROLES]);
  if (accessError) return accessError;
  if (!template.referenceUrl) return apiError("Upload a PDF reference first", 400, "VALIDATION");
  let mappings: PayslipPdfFieldMapping[];
  try { mappings = JSON.parse(template.fieldMappings || "[]"); } catch { return apiError("Template field mapping is invalid", 400, "VALIDATION"); }
  if (!mappings.length) return apiError("Map at least one PDF field before generating", 400, "VALIDATION");
  const source = await fetch(template.referenceUrl);
  if (!source.ok) return apiError("Could not load the uploaded PDF", 502, "SERVER_ERROR");
  const pdf = await PDFDocument.load(await source.arrayBuffer());
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const vars = payslipMergeVars({ companyName: record.company.name, currency: record.company.currency, employee: record.employee, record });
  for (const mapping of mappings) {
    const page = pdf.getPage(mapping.page - 1);
    if (!page || !vars[mapping.field as keyof typeof vars]) continue;
    const value = vars[mapping.field as keyof typeof vars];
    page.drawRectangle({ x: mapping.x, y: mapping.y, width: mapping.width, height: mapping.height, color: rgb(1, 1, 1) });
    page.drawText(value, { x: mapping.x, y: mapping.y + Math.max(0, (mapping.height - (mapping.fontSize || 10)) / 2), size: mapping.fontSize || 10, maxWidth: mapping.width, font, color: rgb(0.05, 0.05, 0.05) });
  }
  const bytes = await pdf.save();
    return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="Payslip-${record.employee.empCode}-${record.month}-${record.year}.pdf"` } });
}