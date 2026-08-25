import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, requireTenant } from "@/lib/api-auth";
import { PAYSLIP_REQUEST_REASONS } from "@/lib/payslip-request";
import { parseBody, serverError } from "@/lib/validate";
import { revalidateModule } from "@/lib/revalidate";
import { hasAnyRole, HR_ROLES, PAYROLL_ROLES } from "@/lib/rbac";

const reasonValues = PAYSLIP_REQUEST_REASONS.map((r) => r.value) as [
  string,
  ...string[],
];

const createSchema = z.object({
  monthCount: z.coerce.number().int().min(1).max(3),
  reasonType: z.enum(reasonValues),
  reasonText: z.string().trim().min(15).max(2000),
});

function canReviewPayslipRequests(role: string) {
  return hasAnyRole(role, [...HR_ROLES, ...PAYROLL_ROLES]);
}

export async function GET(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;
  if (!tenant.companyId) return apiError("No company", 400);

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || undefined;
  const review = canReviewPayslipRequests(tenant.role);

  try {
    const me = await db.employee.findFirst({
      where: { userId: tenant.userId, user: { companyId: tenant.companyId } },
      select: { id: true },
    });

    const requests = await db.payslipRequest.findMany({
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
    return serverError("payslip-requests", err, "Failed to list requests");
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

    const pending = await db.payslipRequest.findFirst({
      where: { employeeId: me.id, status: "PENDING" },
    });
    if (pending) {
      return apiError(
        "You already have a pending payslip request. Wait for HR review.",
        409,
        "CONFLICT"
      );
    }

    const created = await db.payslipRequest.create({
      data: {
        companyId: tenant.companyId,
        employeeId: me.id,
        monthCount: parsed.data.monthCount,
        reasonType: parsed.data.reasonType,
        reasonText: parsed.data.reasonText.trim(),
        status: "PENDING",
      },
    });

    revalidateModule("payroll", [
      "/dashboard",
      "/dashboard/my-payslips",
      "/dashboard/payroll/payslip-requests",
    ]);

    return Response.json({ success: true, request: created });
  } catch (err) {
    return serverError("payslip-request-create", err, "Failed to submit request");
  }
}
