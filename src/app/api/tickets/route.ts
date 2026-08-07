import { db } from "@/lib/db";
import {
  HR_ROLES,
  apiError,
  requireSelfOrRoles,
  requireTenant,
} from "@/lib/api-auth";
import { assertEmployeeInTenant } from "@/lib/tenant";
import { parseBody, serverError } from "@/lib/validate";
import { ticketCreateSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const { tenant, error } = await requireTenant();
  if (error) return error;

  try {
    const parsed = await parseBody(req, ticketCreateSchema);
    if (!parsed.ok) return parsed.error;
    const { employeeId, category, title, description, priority } = parsed.data;

    if (!(await assertEmployeeInTenant(employeeId, tenant.companyId))) {
      return apiError("Employee not found in your company", 403, "FORBIDDEN");
    }

    const selfErr = await requireSelfOrRoles(tenant, employeeId, [...HR_ROLES]);
    if (selfErr) return selfErr;

    const ticket = await db.ticket.create({
      data: {
        employeeId,
        category,
        title,
        description,
        priority: priority || "MEDIUM",
        status: "OPEN",
      },
    });

    return Response.json({ success: true, ticket });
  } catch (err) {
    return serverError("tickets", err, "Failed");
  }
}
