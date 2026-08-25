import {
  buildTemplateCsv,
  buildTemplateXlsxBuffer,
} from "@/lib/employee-import";
import { HR_ROLES, requireRoles, requireTenant } from "@/lib/api-auth";

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  const { searchParams } = new URL(req.url);
  const format = (searchParams.get("format") || "csv").toLowerCase();

  if (format === "xlsx" || format === "excel") {
    const buf = await buildTemplateXlsxBuffer();
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="emphcm-employees-template.xlsx"',
      },
    });
  }

  const csv = buildTemplateCsv();
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="emphcm-employees-template.csv"',
    },
  });
}
