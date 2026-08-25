import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertJobInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { applicationCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES, "RECRUITER"]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, applicationCreateSchema);
    if (!parsed.ok) return parsed.error;
    const {
      jobPostingId,
      candidateName,
      candidateEmail,
      phone,
      coverLetter,
      resumeUrl,
    } = parsed.data;

    if (!(await assertJobInTenant(jobPostingId, tenant.companyId))) {
      return apiError("Job not found in your company", 403, "FORBIDDEN");
    }

    const app = await db.application.create({
      data: {
        jobPostingId,
        candidateName,
        candidateEmail,
        phone: phone || null,
        coverLetter: coverLetter || null,
        resumeUrl: resumeUrl || null,
      },
    });
    return Response.json({ success: true, app });
  } catch (err) {
    return serverError("applications", err, "Failed to add application");
  }
}
