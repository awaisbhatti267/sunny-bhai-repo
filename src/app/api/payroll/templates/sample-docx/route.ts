import { HR_ROLES, requireRoles, requireTenant } from "@/lib/api-auth";
import { buildSamplePayslipDocx } from "@/lib/payslip-docx";
import { serverError } from "@/lib/validate";

/** Download a starter Word payslip with all {{placeholders}} filled in as examples. */
export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES, "FINANCE"]);
  if (roleErr) return roleErr;

  try {
    const buf = buildSamplePayslipDocx();
    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition":
          'attachment; filename="EmpHCM-payslip-placeholders-sample.docx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return serverError(
      "payroll/templates/sample-docx",
      err,
      "Failed to build sample Word template"
    );
  }
}
