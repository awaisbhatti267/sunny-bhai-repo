import { z } from "zod";
import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { IMPORT_BATCH_SIZE } from "@/lib/employee-import";
import {
  commitEmployeeImportBatch,
  linkManagersByEmpCode,
} from "@/lib/employee-import-commit";
import { parseBody, serverError } from "@/lib/validate";
import { revalidateModule } from "@/lib/revalidate";

const rowSchema = z.object({
  row: z.number(),
  ok: z.boolean(),
  errors: z.array(z.string()),
  warnings: z.array(z.string()).optional(),
  data: z
    .object({
      email: z.string(),
      firstName: z.string(),
      lastName: z.string(),
      department: z.string(),
      position: z.string(),
      joiningDate: z.string(),
      empCode: z.string().optional(),
      phone: z.string().optional(),
      dateOfBirth: z.string().optional(),
      gender: z.string().optional(),
      nationalId: z.string().optional(),
      basicSalary: z.number().optional(),
      bankName: z.string().optional(),
      bankAccount: z.string().optional(),
      address: z.string().optional(),
      city: z.string().optional(),
      country: z.string().optional(),
      managerEmpCode: z.string().optional(),
      employmentType: z.string().optional(),
      workLocation: z.string().optional(),
      status: z.string().optional(),
      emergencyName: z.string().optional(),
      emergencyRelation: z.string().optional(),
      emergencyPhone: z.string().optional(),
      avatarUrl: z.string().optional(),
      cnicFrontUrl: z.string().optional(),
      cnicBackUrl: z.string().optional(),
    })
    .nullable(),
});

const commitSchema = z
  .object({
    rows: z.array(rowSchema).max(IMPORT_BATCH_SIZE).optional().default([]),
    empCodeStart: z.number().int().min(0).optional(),
    linkManagers: z.boolean().optional(),
    managerLinks: z
      .array(
        z.object({
          empCode: z.string(),
          managerEmpCode: z.string(),
        })
      )
      .optional(),
  })
  .refine(
    (d) =>
      (d.linkManagers && (d.managerLinks?.length ?? 0) > 0) ||
      (d.rows?.length ?? 0) > 0,
    { message: "Provide rows or manager links" }
  );

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, commitSchema);
    if (!parsed.ok) return parsed.error;

    const { rows, linkManagers, managerLinks } = parsed.data;

    let empCodeStart = parsed.data.empCodeStart;
    if (empCodeStart == null) {
      empCodeStart = await db.employee.count({
        where: { user: { companyId: tenant.companyId } },
      });
    }

    if (linkManagers && managerLinks?.length) {
      const linked = await linkManagersByEmpCode(
        tenant.companyId,
        managerLinks
      );
      revalidateModule("employees");
      return Response.json({
        success: true,
        linked,
        created: 0,
        skipped: 0,
        errors: [],
        createdLogins: [],
        managerLinksPending: [],
        nextEmpCodeStart: empCodeStart,
      });
    }

    const okRows = (rows || []).filter((r) => r.ok && r.data);
    if (okRows.length === 0) {
      return apiError("No valid rows in this batch", 400, "VALIDATION");
    }

    const result = await commitEmployeeImportBatch({
      companyId: tenant.companyId,
      rows: (rows || []).map((r) => ({
        row: r.row,
        ok: r.ok,
        errors: r.errors,
        warnings: r.warnings || [],
        data: r.data,
      })),
      empCodeStart,
    });

    revalidateModule("employees");

    return Response.json({
      success: true,
      created: result.created,
      skipped: result.skipped,
      errors: result.errors,
      createdLogins: result.createdLogins,
      managerLinksPending: result.managerLinksPending,
      mediaWarnings: result.mediaWarnings,
      nextEmpCodeStart: result.nextEmpCodeStart,
      note: "Each new login has its own temporaryPassword in createdLogins (shown once). Photos download from Drive when links are public.",
    });
  } catch (err) {
    return serverError("employees-import-commit", err, "Import failed");
  }
}
