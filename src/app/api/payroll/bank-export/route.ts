import { db } from "@/lib/db";
import { PAYROLL_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { parseQuery, serverError } from "@/lib/validate";
import { payrollMonthQuerySchema } from "@/lib/validators";

function csvEscape(value: string | number | null | undefined): string {
  const s = value == null ? "" : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...PAYROLL_ROLES]);
  if (roleErr) return roleErr;

  const q = parseQuery(new URL(req.url).searchParams, payrollMonthQuerySchema);
  if (!q.ok) return q.error;
  const { month, year } = q.data;

  try {
    const records = await db.payrollRecord.findMany({
      where: {
        month,
        year,
        status: { in: ["PROCESSED", "PAID"] },
        ...viaEmployee(tenant.companyId),
      },
      include: {
        employee: {
          select: {
            firstName: true,
            lastName: true,
            empCode: true,
            bankName: true,
            bankAccount: true,
          },
        },
      },
      orderBy: { employee: { firstName: "asc" } },
    });

    const header = [
      "empCode",
      "employeeName",
      "bankName",
      "bankAccount",
      "netPay",
      "status",
    ];
    const rows = records.map((r) =>
      [
        csvEscape(r.employee.empCode),
        csvEscape(`${r.employee.firstName} ${r.employee.lastName}`),
        csvEscape(r.employee.bankName),
        csvEscape(r.employee.bankAccount),
        csvEscape(r.netPay),
        csvEscape(r.status),
      ].join(",")
    );

    const csv = [header.join(","), ...rows].join("\n");
    const filename = `bank-export-${year}-${String(month).padStart(2, "0")}.csv`;

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return serverError("payroll/bank-export", err, "Failed to export bank CSV");
  }
}
