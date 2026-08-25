import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import {
  assertDeptInTenant,
  assertPositionInTenant,
  companyTenantWhere,
} from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { manpowerCreateSchema } from "@/lib/validators";

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const yearParam = searchParams.get("year");

  try {
    const plans = await db.manpowerPlan.findMany({
      where: {
        ...companyTenantWhere(tenant.companyId),
        ...(yearParam ? { year: Number(yearParam) } : {}),
      },
      include: {
        department: { select: { id: true, name: true } },
        position: { select: { id: true, title: true } },
      },
      orderBy: [{ year: "desc" }, { department: { name: "asc" } }],
    });
    return Response.json({ success: true, plans });
  } catch (err) {
    return serverError("manpower", err, "Failed to list manpower plans");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, manpowerCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { departmentId, positionId, year, plannedHeadcount, notes, status } =
      parsed.data;

    if (!(await assertDeptInTenant(departmentId, tenant.companyId))) {
      return apiError("Department not in tenant", 403, "FORBIDDEN");
    }
    if (!(await assertPositionInTenant(positionId, tenant.companyId))) {
      return apiError("Position not in tenant", 403, "FORBIDDEN");
    }

    const plan = await db.manpowerPlan.create({
      data: {
        companyId: tenant.companyId,
        departmentId,
        positionId,
        year,
        plannedHeadcount,
        notes: notes || null,
        status: status || "DRAFT",
      },
      include: {
        department: { select: { id: true, name: true } },
        position: { select: { id: true, title: true } },
      },
    });
    return Response.json({ success: true, plan });
  } catch (err) {
    return serverError("manpower", err, "Failed to create plan (may already exist)");
  }
}
