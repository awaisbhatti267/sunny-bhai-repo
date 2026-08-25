import { db } from "@/lib/db";
import { HR_ROLES, apiError, requireRoles, requireTenant } from "@/lib/api-auth";
import { assertEmployeeInTenant } from "@/lib/tenant";
import { DEFAULT_ONBOARDING_STEPS } from "@/lib/onboarding";
import { parseBody, serverError } from "@/lib/validate";
import { onboardingPatchSchema } from "@/lib/validators";

type Step = { id: string; label: string; done: boolean };

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ employeeId: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const { employeeId } = await params;
  if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
    return apiError("Employee not found", 404, "NOT_FOUND");
  }

  let checklist = await db.onboardingChecklist.findUnique({
    where: { employeeId },
  });

  if (!checklist) {
    checklist = await db.onboardingChecklist.create({
      data: {
        employeeId,
        stepsJson: JSON.stringify(DEFAULT_ONBOARDING_STEPS),
        progressPercent: 0,
      },
    });
  }

  const steps = JSON.parse(checklist.stepsJson) as Step[];
  return Response.json({ ...checklist, steps });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ employeeId: string }> }
) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  const roleErr = await requireRoles(tenant, [...HR_ROLES]);
  if (roleErr) return roleErr;

  const { employeeId } = await params;
  if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
    return apiError("Employee not found", 404, "NOT_FOUND");
  }

  try {
    const parsed = await parseBody(req, onboardingPatchSchema);
    if (!parsed.ok) return parsed.error;

    const steps: Step[] = parsed.data.steps.map((s) => ({
      id: s.id,
      label: s.label || s.id,
      done: s.done,
    }));

    const doneCount = steps.filter((s) => s.done).length;
    const progressPercent =
      steps.length === 0 ? 0 : Math.round((doneCount / steps.length) * 100);
    const completedAt = progressPercent === 100 ? new Date() : null;

    const checklist = await db.onboardingChecklist.upsert({
      where: { employeeId },
      create: {
        employeeId,
        stepsJson: JSON.stringify(steps),
        progressPercent,
        completedAt,
      },
      update: {
        stepsJson: JSON.stringify(steps),
        progressPercent,
        completedAt,
      },
    });

    return Response.json({
      success: true,
      checklist: { ...checklist, steps },
    });
  } catch (err) {
    return serverError("onboarding", err, "Failed to update onboarding");
  }
}
