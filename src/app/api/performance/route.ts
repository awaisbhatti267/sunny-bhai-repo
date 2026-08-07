import { db } from "@/lib/db";
import { APPROVER_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertEmployeeInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { performanceCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
  if (roleErr) return roleErr;

  try {
    const parsed = await parseBody(req, performanceCreateSchema);
    if (!parsed.ok) return parsed.error;
    const {
      employeeId,
      reviewerId,
      period,
      type,
      kpiScore,
      behaviorScore,
      strengths,
      improvements,
      goals,
      reviewDate,
    } = parsed.data;

    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not in your company", 403, "FORBIDDEN");
    }
    if (!(await assertEmployeeInTenant(reviewerId, tenant.companyId))) {
      return apiError("Reviewer not in your company", 403, "FORBIDDEN");
    }

    const overall =
      kpiScore != null && behaviorScore != null
        ? (Number(kpiScore) + Number(behaviorScore)) / 2
        : null;
    let rating = "MEETS";
    if (overall !== null) {
      if (overall >= 4.5) rating = "OUTSTANDING";
      else if (overall >= 3.5) rating = "EXCEEDS";
      else if (overall >= 2.5) rating = "MEETS";
      else if (overall >= 1.5) rating = "NEEDS_IMPROVEMENT";
      else rating = "UNSATISFACTORY";
    }

    const review = await db.performanceReview.create({
      data: {
        employeeId,
        reviewerId,
        period,
        type: type || "ANNUAL",
        kpiScore: kpiScore != null ? Number(kpiScore) : null,
        behaviorScore: behaviorScore != null ? Number(behaviorScore) : null,
        overallScore: overall,
        rating,
        strengths: strengths || null,
        improvements: improvements || null,
        goals: goals || null,
        status: "PENDING",
        reviewDate: reviewDate ? new Date(reviewDate) : new Date(),
      },
    });
    return Response.json({ success: true, review });
  } catch (err) {
    return serverError("performance", err, "Failed to create review");
  }
}
