import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertApplicationInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { interviewCreateSchema } from "@/lib/validators";

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const applicationId = searchParams.get("applicationId");

  const interviews = await db.interview.findMany({
    where: {
      ...(applicationId ? { applicationId } : {}),
      application: {
        jobPosting: {
          OR: [
            { companyId: tenant.companyId },
            { department: { companyId: tenant.companyId } },
          ],
        },
      },
    },
    orderBy: { scheduledAt: "asc" },
  });

  return Response.json(interviews);
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, interviewCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { applicationId, type, scheduledAt, duration, location, notes } =
      parsed.data;

    if (!(await assertApplicationInTenant(applicationId, tenant.companyId))) {
      return apiError("Application not found", 403, "FORBIDDEN");
    }

    const interview = await db.interview.create({
      data: {
        applicationId,
        type: type || "HR",
        scheduledAt: new Date(scheduledAt),
        duration: duration ? Number(duration) : 60,
        location: location || null,
        notes: notes || null,
      },
    });

    await db.application.update({
      where: { id: applicationId },
      data: { status: "INTERVIEW" },
    });

    return Response.json({ success: true, interview });
  } catch (err) {
    return serverError("interviews", err, "Failed to create interview");
  }
}
