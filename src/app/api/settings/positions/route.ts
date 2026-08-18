import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertDeptInTenant, companyTenantWhere } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { positionCreateSchema } from "@/lib/validators";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const positions = await db.position.findMany({
      where: companyTenantWhere(tenant.companyId),
      include: { department: { select: { id: true, name: true } } },
      orderBy: { title: "asc" },
      take: 200,
    });
    return Response.json({ success: true, positions });
  } catch (err) {
    return serverError("settings/positions/GET", err, "Failed to list positions");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, positionCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { title, code, level, departmentId, minSalary, maxSalary } =
      parsed.data;

    if (!(await assertDeptInTenant(departmentId, tenant.companyId))) {
      return apiError("Department not in your company", 403, "FORBIDDEN");
    }
    const pos = await db.position.create({
      data: {
        title,
        code,
        level: level || "MID",
        departmentId,
        companyId: tenant.companyId,
        minSalary: minSalary ?? null,
        maxSalary: maxSalary ?? null,
      },
    });
    return NextResponse.json({ success: true, pos });
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.message.includes("Unique")
        ? "Position code already exists"
        : "Failed";
    return serverError("settings/positions", err, msg);
  }
}
