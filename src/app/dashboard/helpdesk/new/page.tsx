import { db } from "@/lib/db";
import { TicketForm } from "@/components/helpdesk/TicketForm";
import {
  requirePageTenant,
  employeeTenantWhere,
  getMyEmployeeId,
  isEmployeeRole,
} from "@/lib/tenant";

export default async function NewTicketPage() {
  const tenant = await requirePageTenant();
  const employeeView = isEmployeeRole(tenant.role);
  const myEmployeeId = employeeView ? await getMyEmployeeId() : null;

  const employees = await db.employee.findMany({
    where:
      employeeView && myEmployeeId
        ? { id: myEmployeeId }
        : { status: "ACTIVE", ...employeeTenantWhere(tenant.companyId) },
    select: { id: true, firstName: true, lastName: true, empCode: true },
    orderBy: { firstName: "asc" },
  });

  const lockedEmployeeId =
    employeeView && myEmployeeId ? myEmployeeId : undefined;

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">New Help Desk Ticket</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {employeeView
            ? "Submit a support request for yourself"
            : "Submit a support request for IT or admin"}
        </p>
      </div>
      <TicketForm
        employees={employees}
        lockedEmployeeId={lockedEmployeeId}
        hideEmployeeSelect={!!lockedEmployeeId}
      />
    </div>
  );
}
