import { db } from "@/lib/db";
import {
  HR_ROLES,
  PAYROLL_ROLES,
  apiError,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { hasAnyRole } from "@/lib/rbac";
import { getMyEmployeeId, viaEmployee } from "@/lib/tenant";
import { canEmployeeDownloadPayslip } from "@/lib/payslip-access";
import {
  getPayslipPdfMeta,
  payslipMergeVars,
} from "@/lib/payslip-templates";
import {
  fetchPayslipPdfBuffer,
  fillPayslipPdf,
} from "@/lib/payslip-pdf";
import { serverError } from "@/lib/validate";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const PRIVILEGED = [...new Set([...HR_ROLES, ...PAYROLL_ROLES])];

/** Fill company fillable-PDF template — parallel to Word .docx route; does not touch Word. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { id } = await params;
  const requestId = new URL(req.url).searchParams.get("requestId");

  try {
    const record = await db.payrollRecord.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
      include: {
        employee: {
          include: { department: true, position: true },
        },
      },
    });
    if (!record) return apiError("Payroll record not found", 404, "NOT_FOUND");

    const accessErr = await requireSelfOrRoles(tenant, record.employeeId, PRIVILEGED);
    if (accessErr) return accessErr;

    if (!hasAnyRole(tenant.role, PRIVILEGED)) {
      const myId = await getMyEmployeeId();
      if (!myId || myId !== record.employeeId) {
        return apiError("Forbidden", 403, "FORBIDDEN");
      }
      const allowed = await canEmployeeDownloadPayslip({
        employeeId: myId,
        companyId: tenant.companyId,
        payrollRecordId: record.id,
        requestId,
      });
      if (!allowed) {
        return apiError(
          "Official company slip download requires an approved payslip request",
          403,
          "FORBIDDEN"
        );
      }
    }

    const template = await db.payslipTemplate.findFirst({
      where: { companyId: tenant.companyId, isActive: true },
      include: { company: { select: { name: true, currency: true } } },
    });
    const pdfMeta = getPayslipPdfMeta(template);
    if (!template || !pdfMeta?.url) {
      return apiError(
        "No active fillable PDF payslip template. Upload one in Payroll settings (Word stays unchanged).",
        404,
        "NOT_FOUND"
      );
    }

    const vars = payslipMergeVars({
      companyName: template.company.name,
      currency: template.company.currency,
      employee: record.employee,
      record,
    });

    const source = await fetchPayslipPdfBuffer(pdfMeta.url);
    const filled = await fillPayslipPdf(source, vars);
    const emp = record.employee;
    const filename = `Payslip-${emp.empCode}-${MONTHS[record.month - 1]}-${record.year}-Company.pdf`;

    return new Response(new Uint8Array(filled), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const msg =
      err instanceof Error && err.message
        ? err.message
        : "Failed to generate company PDF payslip";
    return serverError("payroll/[id]/company-payslip-pdf", err, msg);
  }
}
