import { db } from "@/lib/db";
import {
  HR_ROLES,
  apiError,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { assertCourseInTenant, assertEmployeeInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { trainingEnrollSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, trainingEnrollSchema);
    if (!parsed.ok) return parsed.error;
    const { courseId, employeeId } = parsed.data;

    if (!(await assertCourseInTenant(courseId, tenant.companyId))) {
      return apiError("Course not found in your company", 403, "FORBIDDEN");
    }
    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not found in your company", 403, "FORBIDDEN");
    }

    const selfErr = await requireSelfOrRoles(tenant, employeeId, [...HR_ROLES]);
    if (selfErr) return selfErr;

    const course = await db.trainingCourse.findUnique({
      where: { id: courseId },
      include: { _count: { select: { enrollments: true } } },
    });
    if (!course) return apiError("Course not found", 404, "NOT_FOUND");

    if (
      course.maxCapacity != null &&
      course._count.enrollments >= course.maxCapacity
    ) {
      return apiError("Course is at full capacity", 422, "VALIDATION");
    }

    const existing = await db.employeeTraining.findFirst({
      where: { courseId, employeeId },
    });
    if (existing) {
      return apiError("Already enrolled", 409, "CONFLICT");
    }

    const enrollment = await db.employeeTraining.create({
      data: {
        courseId,
        employeeId,
        status: "ENROLLED",
      },
    });

    return Response.json({ success: true, enrollment });
  } catch (err) {
    return serverError("training/enroll", err, "Failed to enroll");
  }
}
