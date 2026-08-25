import { db } from "@/lib/db";
import {
  apiError,
  requireRoles,
  requireTenant,
} from "@/lib/api-auth";
import { HR_ROLES, PAYROLL_ROLES } from "@/lib/rbac";
import { serverError } from "@/lib/validate";

const REVIEW_ROLES = [...new Set([...HR_ROLES, ...PAYROLL_ROLES])];

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, REVIEW_ROLES);
  if (roleErr) return roleErr;

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "PENDING";

  try {
    const rows = await db.overtimeRecord.findMany({
      where: {
        companyId: tenant.companyId,
        ...(status ? { status } : {}),
      },
      orderBy: { date: "desc" },
      take: 100,
      include: {
        employee: {
          select: {
            firstName: true,
            lastName: true,
            empCode: true,
            department: { select: { name: true } },
          },
        },
      },
    });
    return Response.json({ success: true, records: rows });
  } catch (err) {
    return serverError("overtime GET", err, "Failed to list overtime");
  }
}
