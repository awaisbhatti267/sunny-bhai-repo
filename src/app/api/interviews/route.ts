import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { scheduleInterview } from "@/lib/talent-actions";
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
    if (!tenant.companyId) {
      return apiError("No company on this account", 403, "FORBIDDEN");
    }
    const saved = await scheduleInterview({
      companyId: tenant.companyId,
      applicationId: parsed.data.applicationId,
      type: parsed.data.type,
      scheduledAt: parsed.data.scheduledAt,
      duration: parsed.data.duration,
      location: parsed.data.location,
      notes: parsed.data.notes,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }
    return Response.json({ success: true, interview: saved.interview });
  } catch (err) {
    return serverError("interviews", err, "Failed to create interview");
  }
}
