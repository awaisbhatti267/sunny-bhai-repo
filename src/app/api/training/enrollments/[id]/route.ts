import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertCourseInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { enrollmentPatchSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    const existing = await db.employeeTraining.findFirst({
      where: { id, course: { companyId: tenant.companyId } },
    });
    if (!existing) return apiError("Enrollment not found", 404, "NOT_FOUND");

    if (!(await assertCourseInTenant(existing.courseId, tenant.companyId))) {
      return apiError("Course not in tenant", 403, "FORBIDDEN");
    }

    const parsed = await parseBody(req, enrollmentPatchSchema);
    if (!parsed.ok) return parsed.error;
    const { status, score, certificate } = parsed.data;

    const enrollment = await db.employeeTraining.update({
      where: { id },
      data: {
        status: status || undefined,
        score: score !== undefined && score !== null ? Number(score) : undefined,
        certificate: certificate !== undefined ? certificate || null : undefined,
        completedAt:
          status === "COMPLETED"
            ? new Date()
            : status
              ? null
              : undefined,
      },
    });

    return Response.json({ success: true, enrollment });
  } catch (err) {
    return serverError("training/enrollments/[id]", err, "Failed to update enrollment");
  }
}
