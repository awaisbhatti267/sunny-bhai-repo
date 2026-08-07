import { db } from "@/lib/db";
import { APPROVER_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { viaEmployee } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { performancePatchSchema } from "@/lib/validators";

function ratingFromOverall(overall: number | null): string {
  if (overall === null) return "MEETS";
  if (overall >= 4.5) return "OUTSTANDING";
  if (overall >= 3.5) return "EXCEEDS";
  if (overall >= 2.5) return "MEETS";
  if (overall >= 1.5) return "NEEDS_IMPROVEMENT";
  return "UNSATISFACTORY";
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...APPROVER_ROLES]);
  if (roleErr) return roleErr;

  const { id } = await params;
  try {
    const existing = await db.performanceReview.findFirst({
      where: { id, ...viaEmployee(tenant.companyId) },
    });
    if (!existing) return apiError("Review not found", 404, "NOT_FOUND");

    const parsed = await parseBody(req, performancePatchSchema);
    if (!parsed.ok) return parsed.error;
    const {
      kpiScore,
      behaviorScore,
      strengths,
      improvements,
      goals,
      status,
    } = parsed.data;

    const kpi =
      kpiScore !== undefined ? (kpiScore != null ? Number(kpiScore) : null) : existing.kpiScore;
    const behavior =
      behaviorScore !== undefined
        ? behaviorScore != null
          ? Number(behaviorScore)
          : null
        : existing.behaviorScore;
    const overall =
      kpi != null && behavior != null ? (kpi + behavior) / 2 : existing.overallScore;

    const review = await db.performanceReview.update({
      where: { id },
      data: {
        kpiScore: kpiScore !== undefined ? (kpiScore != null ? Number(kpiScore) : null) : undefined,
        behaviorScore:
          behaviorScore !== undefined
            ? behaviorScore != null
              ? Number(behaviorScore)
              : null
            : undefined,
        overallScore: overall,
        rating: ratingFromOverall(overall),
        strengths: strengths !== undefined ? strengths : undefined,
        improvements: improvements !== undefined ? improvements : undefined,
        goals: goals !== undefined ? goals : undefined,
        status: status || undefined,
      },
    });

    return Response.json({ success: true, review });
  } catch (err) {
    return serverError("performance/[id]", err, "Failed to update review");
  }
}
