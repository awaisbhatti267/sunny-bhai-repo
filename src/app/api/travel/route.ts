import {
  HR_ROLES,
  apiError,
  requireSelfOrRoles,
  requireTenant,
  resolveEssEmployeeId,
} from "@/lib/api-auth";
import { assertEmployeeInTenant } from "@/lib/tenant";
import { submitTravelRequest } from "@/lib/ess-actions";
import { parseBody, serverError } from "@/lib/validate";
import { travelCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, travelCreateSchema);
    if (!parsed.ok) return parsed.error;
    const {
      employeeId: bodyEmployeeId,
      destination,
      purpose,
      departureDate,
      returnDate,
      departDate,
      transport,
      accommodation,
      estimatedCost,
      notes,
    } = parsed.data;

    const resolved = await resolveEssEmployeeId(tenant, bodyEmployeeId);
    if (resolved.error) return resolved.error;
    const employeeId = resolved.employeeId;

    const leaveDate = departureDate || departDate;

    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not found in your company", 403, "FORBIDDEN");
    }

    const selfErr = await requireSelfOrRoles(tenant, employeeId, [...HR_ROLES]);
    if (selfErr) return selfErr;

    if (!leaveDate) {
      return apiError("Departure date required", 400, "VALIDATION");
    }

    const saved = await submitTravelRequest({
      employeeId,
      companyId: tenant.companyId,
      destination,
      purpose: purpose || "",
      departureDate: String(leaveDate),
      returnDate: returnDate ? String(returnDate) : null,
      transport: transport || null,
      accommodation: accommodation || null,
      estimatedCost: estimatedCost != null ? Number(estimatedCost) : null,
      notes: notes || null,
    });
    if (!saved.ok) {
      return apiError(saved.message, saved.status, saved.code);
    }

    return Response.json({ success: true, travel: saved.data });
  } catch (err) {
    return serverError("travel", err, "Failed");
  }
}
