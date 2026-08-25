import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { interviewPatchSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    const existing = await db.interview.findFirst({
      where: {
        id,
        application: {
          jobPosting: {
            OR: [
              { companyId: tenant.companyId },
              { department: { companyId: tenant.companyId } },
            ],
          },
        },
      },
    });
    if (!existing) return apiError("Interview not found", 404, "NOT_FOUND");

    const parsed = await parseBody(req, interviewPatchSchema);
    if (!parsed.ok) return parsed.error;
    const { result, feedback, scheduledAt, notes, type, location, duration } =
      parsed.data;

    if (result && !["PASS", "FAIL", "HOLD"].includes(result)) {
      return apiError("Invalid result", 400, "VALIDATION");
    }

    const interview = await db.interview.update({
      where: { id },
      data: {
        result: result ?? undefined,
        feedback: feedback ?? undefined,
        notes: notes ?? undefined,
        type: type ?? undefined,
        location: location ?? undefined,
        duration: duration !== undefined ? Number(duration) : undefined,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
      },
    });

    return Response.json({ success: true, interview });
  } catch (err) {
    return serverError("interviews/[id]", err, "Failed");
  }
}
