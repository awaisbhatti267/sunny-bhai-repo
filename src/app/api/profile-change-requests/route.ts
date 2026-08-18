import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import {
  hasMeaningfulChange,
  normalizeProposed,
  profileChangeFieldsSchema,
  snapshotEmployeeProfile,
} from "@/lib/profile-change-request";
import { parseBody, serverError } from "@/lib/validate";
import { revalidateModule } from "@/lib/revalidate";
import { hasAnyRole, HR_ROLES } from "@/lib/rbac";

const createSchema = z.object({
  proposed: profileChangeFieldsSchema,
  note: z.string().trim().max(1000).optional().nullable(),
});

function canReview(role: string) {
  return hasAnyRole(role, HR_ROLES);
}

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || undefined;
  const review = canReview(tenant.role);

  try {
    const me = await db.employee.findFirst({
      where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
      select: { id: true },
    });

    const requests = await db.profileChangeRequest.findMany({
      where: {
        companyId: tenant.companyId,
        ...(status ? { status } : {}),
        ...(review
          ? {}
          : me
            ? { employeeId: me.id }
            : { employeeId: "__none__" }),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            empCode: true,
            email: true,
            department: { select: { name: true } },
          },
        },
      },
    });

    return Response.json({ success: true, requests, canReview: review });
  } catch (err) {
    return serverError("profile-change-list", err, "Failed to list requests");
  }
}

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  try {
    const parsed = await parseBody(req, createSchema);
    if (!parsed.ok) return parsed.error;

    const me = await db.employee.findFirst({
      where: {
        userId: tenant.userId,
        user: { companyId: tenant.companyId },
        status: "ACTIVE",
      },
      select: { id: true },
    });
    if (!me) return apiError("No employee profile linked", 400);

    const pending = await db.profileChangeRequest.findFirst({
      where: { employeeId: me.id, status: "PENDING" },
    });
    if (pending) {
      return apiError(
        "You already have a pending profile change request. Wait for HR review.",
        409,
        "CONFLICT"
      );
    }

    const proposed = normalizeProposed(parsed.data.proposed);
    const current = await snapshotEmployeeProfile(me.id);
    if (!hasMeaningfulChange(proposed, current)) {
      return apiError(
        "Change at least one field before submitting",
        400,
        "VALIDATION"
      );
    }

    const created = await db.profileChangeRequest.create({
      data: {
        companyId: tenant.companyId,
        employeeId: me.id,
        proposedJson: JSON.stringify(proposed),
        currentJson: JSON.stringify(current),
        note: parsed.data.note?.trim() || null,
        status: "PENDING",
      },
    });

    revalidateModule("settings", [
      "/dashboard",
      "/dashboard/settings",
      "/dashboard/settings/profile-requests",
    ]);
    revalidateModule("employees", ["/dashboard/employees"]);

    return Response.json({ success: true, request: created });
  } catch (err) {
    return serverError(
      "profile-change-create",
      err,
      "Failed to submit profile change request"
    );
  }
}
