import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { companyTenantWhere } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { trainingCourseSchema } from "@/lib/validators";

export async function GET() {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const courses = await db.trainingCourse.findMany({
      where: companyTenantWhere(tenant.companyId),
      orderBy: { startDate: "desc" },
      take: 200,
    });
    return Response.json({ success: true, courses });
  } catch (err) {
    return serverError("training/GET", err, "Failed to list courses");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, trainingCourseSchema);
    if (!parsed.ok) return parsed.error;
    const {
      title,
      description,
      trainer,
      instructor,
      category,
      mode,
      startDate,
      endDate,
      duration,
      maxParticipants,
      maxCapacity,
      cost,
    } = parsed.data;

    if (!startDate) {
      return apiError("Title and start date are required", 400, "VALIDATION");
    }

    const course = await db.trainingCourse.create({
      data: {
        companyId: tenant.companyId,
        title,
        description: description || null,
        instructor: trainer || instructor || null,
        category: category || "GENERAL",
        mode: mode || "ONLINE",
        startDate: new Date(startDate),
        endDate: endDate ? new Date(endDate) : null,
        duration: duration ? Number(duration) : 0,
        maxCapacity:
          maxParticipants != null
            ? Number(maxParticipants)
            : maxCapacity != null
              ? Number(maxCapacity)
              : null,
        cost: cost != null ? Number(cost) : null,
        status: "UPCOMING",
      },
    });
    return Response.json({ success: true, course });
  } catch (err) {
    return serverError("training", err, "Failed");
  }
}
