import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import {
  REGULARIZATION_REASONS,
  attachmentsToJson,
} from "@/lib/attendance-regularization";
import { dayStart } from "@/lib/physical-attendance";
import { parseBody, serverError } from "@/lib/validate";
import { revalidateModule } from "@/lib/revalidate";

const reasonValues = REGULARIZATION_REASONS.map((r) => r.value) as [
  string,
  ...string[],
];

const createSchema = z.object({
  date: z.string().min(8),
  reasonType: z.enum(reasonValues),
  reasonText: z.string().trim().min(10).max(2000),
  requestedCheckIn: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional()
    .nullable(),
  requestedCheckOut: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional()
    .nullable(),
  creditHours: z.coerce.number().min(0).max(12).optional().nullable(),
  applyTo: z.enum(["WEB", "PHYSICAL", "BOTH"]).optional(),
  attachmentUrls: z.array(z.string().url()).max(5).optional(),
});

/** Employee: list own · HR: list company (optional status). */
export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || undefined;
  const isHr = ["SUPER_ADMIN", "HR_MANAGER", "HR", "DEPT_HEAD"].includes(tenant.role);

  try {
    const me = await db.employee.findFirst({
      where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
      select: { id: true },
    });

    const where = {
      companyId: tenant.companyId,
      ...(status ? { status } : {}),
      ...(isHr ? {} : me ? { employeeId: me.id } : { employeeId: "__none__" }),
    };

    const requests = await db.attendanceRegularizationRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            empCode: true,
            department: { select: { name: true } },
          },
        },
      },
    });

    return Response.json({ success: true, requests });
  } catch (err) {
    return serverError("regularization-list", err, "Failed to list requests");
  }
}

/** Employee submits a regularization request. */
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

    const day = dayStart(new Date(parsed.data.date));
    if (Number.isNaN(day.getTime())) {
      return apiError("Invalid date", 400, "VALIDATION");
    }

    const maxPast = new Date();
    maxPast.setDate(maxPast.getDate() - 14);
    maxPast.setHours(0, 0, 0, 0);
    if (day < maxPast) {
      return apiError("Can only request for the last 14 days", 400, "VALIDATION");
    }

    const {
      requestedCheckIn,
      requestedCheckOut,
      creditHours,
      reasonText,
      reasonType,
      applyTo,
      attachmentUrls,
    } = parsed.data;

    if (!requestedCheckIn && !requestedCheckOut && !creditHours) {
      return apiError(
        "Provide check-in/out times and/or credit hours",
        400,
        "VALIDATION"
      );
    }

    const pending = await db.attendanceRegularizationRequest.findFirst({
      where: {
        employeeId: me.id,
        date: day,
        status: "PENDING",
      },
    });
    if (pending) {
      return apiError(
        "You already have a pending request for this date",
        409,
        "CONFLICT"
      );
    }

    const created = await db.attendanceRegularizationRequest.create({
      data: {
        companyId: tenant.companyId,
        employeeId: me.id,
        date: day,
        reasonType,
        reasonText: reasonText.trim(),
        requestedCheckIn: requestedCheckIn || null,
        requestedCheckOut: requestedCheckOut || null,
        creditHours: creditHours ?? null,
        applyTo: applyTo ?? "WEB",
        attachmentUrls: attachmentsToJson(attachmentUrls ?? []),
        status: "PENDING",
      },
    });

    revalidateModule("attendance", [
      "/dashboard/attendance",
      "/dashboard/attendance/regularization",
    ]);

    return Response.json({ success: true, request: created });
  } catch (err) {
    return serverError("regularization-create", err, "Failed to submit request");
  }
}
