import { db } from "@/lib/db";
import { apiError } from "@/lib/api-auth";
import { parseBody, serverError } from "@/lib/validate";
import { careersApplySchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    const parsed = await parseBody(req, careersApplySchema);
    if (!parsed.ok) return parsed.error;
    const {
      jobPostingId,
      candidateName,
      candidateEmail,
      phone,
      resumeUrl,
      coverLetter,
    } = parsed.data;

    if (coverLetter && String(coverLetter).length > 5000) {
      return apiError("Cover letter too long", 400, "VALIDATION");
    }

    const job = await db.jobPosting.findFirst({
      where: { id: jobPostingId, status: "OPEN" },
      select: { id: true, deadline: true },
    });
    if (!job) {
      return apiError("Job not found or closed", 404, "NOT_FOUND");
    }
    if (job.deadline < new Date()) {
      return apiError("Application deadline has passed", 400, "VALIDATION");
    }

    const application = await db.application.create({
      data: {
        jobPostingId,
        candidateName: candidateName.trim(),
        candidateEmail: candidateEmail.trim().toLowerCase(),
        phone: phone || null,
        resumeUrl: resumeUrl || null,
        coverLetter: coverLetter || null,
        status: "NEW",
      },
    });

    return Response.json({ success: true, applicationId: application.id });
  } catch (err) {
    return serverError("careers/apply", err, "Failed to submit application");
  }
}
