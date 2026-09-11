import {
  HR_ROLES,
  apiError,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { assertCourseInTenant, assertEmployeeInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { trainingEnrollSchema } from "@/lib/validators";
import { enrollInTraining } from "@/lib/ess-actions";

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

    const saved = await enrollInTraining({
      companyId: tenant.companyId,
      employeeId,
      courseId,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }

    return Response.json({ success: true, enrollment: saved.data });
  } catch (err) {
    return serverError("training/enroll", err, "Failed to enroll");
  }
}
