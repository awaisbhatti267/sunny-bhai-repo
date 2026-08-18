import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertDeptInTenant, companyTenantWhere } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { jobPostingSchema } from "@/lib/validators";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  try {
    const jobs = await db.jobPosting.findMany({
      where: companyTenantWhere(tenant.companyId),
      include: { department: { select: { id: true, name: true } } },
      orderBy: { postedAt: "desc" },
      take: 200,
    });
    return Response.json({ success: true, jobs });
  } catch (err) {
    return serverError("recruitment/GET", err, "Failed to list jobs");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, jobPostingSchema);
    if (!parsed.ok) return parsed.error;
    const {
      title,
      departmentId,
      positions,
      type,
      location,
      description,
      requirements,
      salaryMin,
      salaryMax,
      deadline,
    } = parsed.data;

    if (!(await assertDeptInTenant(departmentId, tenant.companyId))) {
      return apiError("Department not in your company", 403, "FORBIDDEN");
    }

    const job = await db.jobPosting.create({
      data: {
        companyId: tenant.companyId,
        title,
        departmentId,
        positions: positions || 1,
        type: type || "FULL_TIME",
        location,
        description,
        requirements: requirements || "",
        salaryMin: salaryMin ?? null,
        salaryMax: salaryMax ?? null,
        deadline: new Date(deadline),
        status: "OPEN",
      },
    });

    return Response.json({ success: true, job });
  } catch (err) {
    return serverError("recruitment", err, "Failed");
  }
}
