import { db } from "@/lib/db";
import {
  HR_ROLES,
  apiError,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { assertEmployeeInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { travelCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, travelCreateSchema);
    if (!parsed.ok) return parsed.error;
    const {
      employeeId,
      destination,
      purpose,
      departureDate,
      returnDate,
      departDate,
      estimatedCost,
      notes,
    } = parsed.data;

    const leaveDate = departureDate || departDate;

    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not found in your company", 403, "FORBIDDEN");
    }

    const selfErr = await requireSelfOrRoles(tenant, employeeId, [...HR_ROLES]);
    if (selfErr) return selfErr;

    const dep = new Date(leaveDate!);
    const ret = returnDate ? new Date(returnDate) : null;

    const travel = await db.travelRequest.create({
      data: {
        employeeId,
        destination,
        purpose: purpose || "",
        departureDate: dep,
        departDate: dep,
        returnDate: ret,
        estimatedCost: estimatedCost != null ? Number(estimatedCost) : null,
        notes: notes || null,
        status: "PENDING",
      },
    });

    return Response.json({ success: true, travel });
  } catch (err) {
    return serverError("travel", err, "Failed");
  }
}
