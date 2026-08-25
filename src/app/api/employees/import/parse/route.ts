import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import {
  IMPORT_MAX_ROWS,
  autoMapHeaders,
  applyColumnMap,
  parseSpreadsheetBuffer,
  validateMappedRows,
  type ImportField,
} from "@/lib/employee-import";
import { employeeTenantWhere } from "@/lib/tenant";
import { serverError } from "@/lib/validate";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    const mapRaw = form.get("columnMap") as string | null;

    if (!file) return apiError("No file uploaded", 400, "VALIDATION");
    if (file.size > 15 * 1024 * 1024) {
      return apiError("File too large (max 15MB)", 400, "VALIDATION");
    }

    const name = file.name || "upload.csv";
    if (!/\.(csv|xlsx|xls)$/i.test(name)) {
      return apiError("Upload a .csv or .xlsx file", 400, "VALIDATION");
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const sheet = await parseSpreadsheetBuffer(bytes, name);
    if (!sheet.headers.length) {
      return apiError("No header row found", 400, "VALIDATION");
    }
    if (sheet.rows.length === 0) {
      return apiError("File has no data rows", 400, "VALIDATION");
    }
    if (sheet.rows.length > IMPORT_MAX_ROWS) {
      return apiError(
        `Too many rows (max ${IMPORT_MAX_ROWS})`,
        400,
        "VALIDATION"
      );
    }

    let columnMap: Record<string, ImportField | ""> = autoMapHeaders(
      sheet.headers
    );
    if (mapRaw) {
      try {
        const parsed = JSON.parse(mapRaw) as Record<string, ImportField | "">;
        columnMap = { ...columnMap, ...parsed };
      } catch {
        return apiError("Invalid columnMap JSON", 400, "VALIDATION");
      }
    }

    const mapped = applyColumnMap(sheet.rows, columnMap);

    const existing = await db.employee.findMany({
      where: employeeTenantWhere(tenant.companyId),
      select: { email: true },
    });
    const existingUsers = await db.user.findMany({
      where: { companyId: tenant.companyId },
      select: { email: true },
    });
    const emails = new Set(
      [...existing, ...existingUsers].map((e) => e.email.toLowerCase())
    );

    const validated = validateMappedRows(mapped, emails);
    const okCount = validated.filter((v) => v.ok).length;
    const errCount = validated.length - okCount;

    return Response.json({
      success: true,
      filename: name,
      headers: sheet.headers,
      columnMap,
      totalRows: validated.length,
      okCount,
      errorCount: errCount,
      preview: validated.slice(0, 50),
      rows: validated,
    });
  } catch (err) {
    return serverError("employees-import-parse", err, "Failed to parse file");
  }
}
