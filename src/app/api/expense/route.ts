import { db } from "@/lib/db";
import {
  HR_ROLES,
  apiError,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { assertEmployeeInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { expenseCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, expenseCreateSchema);
    if (!parsed.ok) return parsed.error;
    const {
      employeeId,
      category,
      title,
      amount,
      currency,
      expenseDate,
      description,
      receipt,
    } = parsed.data;

    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not found in your company", 403, "FORBIDDEN");
    }

    const selfErr = await requireSelfOrRoles(tenant, employeeId, [...HR_ROLES]);
    if (selfErr) return selfErr;

    const claim = await db.expenseClaim.create({
      data: {
        employeeId,
        category: category || "OTHER",
        title,
        amount,
        currency: currency || "PKR",
        claimDate: expenseDate ? new Date(expenseDate) : new Date(),
        description: description || null,
        receiptUrl: receipt || null,
        status: "PENDING",
      },
    });
    return Response.json({ success: true, claim });
  } catch (err) {
    return serverError("expense", err, "Failed");
  }
}
